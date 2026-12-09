-- Execute no Supabase com Storage habilitado. Só a aplicação no servidor
-- grava objetos neste bucket; use apenas arquivos já aprovados para publicação.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('bridges-public','bridges-public',true,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict(id) do nothing;
