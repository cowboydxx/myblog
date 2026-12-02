-- 文档/记录功能：管理员在网站后台写文章，公开页读取
-- 在 Supabase Dashboard → SQL Editor 中执行一次

create extension if not exists pgcrypto;

create table if not exists public.documents (
    id uuid primary key default gen_random_uuid(),
    author_id uuid not null references auth.users(id) on delete cascade,
    section text not null default 'diary',
    title text not null,
    excerpt text not null default '',
    content text not null default '',
    published boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.documents drop constraint if exists documents_section_check;
alter table public.documents
    add constraint documents_section_check
    check (section in ('diary', 'daily', 'notes', 'ideas', 'travel', 'gaming', 'music', 'my-music'));

create index if not exists documents_public_idx
    on public.documents (published, created_at desc);

create index if not exists documents_section_idx
    on public.documents (section, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.profiles
        where id = auth.uid() and is_admin = true
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.touch_documents_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists documents_touch_updated_at on public.documents;
create trigger documents_touch_updated_at
    before update on public.documents
    for each row execute function public.touch_documents_updated_at();

alter table public.documents enable row level security;

drop policy if exists "documents public read" on public.documents;
create policy "documents public read"
    on public.documents for select
    using (published = true or public.is_admin());

drop policy if exists "documents admin insert" on public.documents;
create policy "documents admin insert"
    on public.documents for insert to authenticated
    with check (public.is_admin());

drop policy if exists "documents admin update" on public.documents;
create policy "documents admin update"
    on public.documents for update to authenticated
    using (public.is_admin())
    with check (public.is_admin());

drop policy if exists "documents admin delete" on public.documents;
create policy "documents admin delete"
    on public.documents for delete to authenticated
    using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.documents to anon, authenticated;
grant insert, update, delete on public.documents to authenticated;

-- 图片存储桶：公开读取，管理员写入
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'documents',
    'documents',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "documents images public read" on storage.objects;
create policy "documents images public read"
    on storage.objects for select
    using (bucket_id = 'documents');

drop policy if exists "documents images admin write" on storage.objects;
create policy "documents images admin write"
    on storage.objects for all to authenticated
    using (bucket_id = 'documents' and public.is_admin())
    with check (bucket_id = 'documents' and public.is_admin());
