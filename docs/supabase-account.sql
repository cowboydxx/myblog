-- 账号中心：头像存储 + 管理员查看注册用户
-- 在 Supabase Dashboard → SQL Editor 中执行一次

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'avatars',
    'avatars',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read"
    on storage.objects for select
    using (bucket_id = 'avatars');

drop policy if exists "avatars user write" on storage.objects;
create policy "avatars user write"
    on storage.objects for all to authenticated
    using (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
    )
    with check (
        bucket_id = 'avatars'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

create or replace function public.admin_list_users()
returns table (
    id uuid,
    email text,
    display_name text,
    avatar_url text,
    is_admin boolean,
    created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
    if not public.is_admin() then
        raise exception 'forbidden';
    end if;

    return query
        select p.id, u.email::text, p.display_name, p.avatar_url, p.is_admin, p.created_at
        from public.profiles p
        join auth.users u on u.id = p.id
        order by p.created_at asc;
end;
$$;

revoke all on function public.admin_list_users() from public;
grant execute on function public.admin_list_users() to authenticated;
