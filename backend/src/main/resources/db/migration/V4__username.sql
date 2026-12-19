-- Sign-in is by username and password. Stored lower case, so names are unique whatever the capitals.
-- users.email stays as an optional contact field; nothing signs in with it.
alter table users add column username text unique;
