-- 匿名点赞：只存每个页面的累计数量
-- 在 Supabase Dashboard → SQL Editor 中执行一次

create table if not exists public.page_likes (
    page_key text primary key,
    count bigint not null default 0,
    updated_at timestamptz not null default now()
);

alter table public.page_likes enable row level security;

drop policy if exists "page likes public read" on public.page_likes;
create policy "page likes public read"
    on public.page_likes for select
    using (true);

grant usage on schema public to anon, authenticated;
grant select on public.page_likes to anon, authenticated;

create or replace function public.add_like(p_page_key text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
    new_count bigint;
begin
    if p_page_key is null or length(p_page_key) < 1 or length(p_page_key) > 200 then
        raise exception 'invalid page key';
    end if;

    insert into public.page_likes (page_key, count)
    values (p_page_key, 1)
    on conflict (page_key) do update
    set count = public.page_likes.count + 1,
        updated_at = now()
    returning count into new_count;

    return new_count;
end;
$$;

revoke all on function public.add_like(text) from public;
grant execute on function public.add_like(text) to anon, authenticated;
