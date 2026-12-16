-- Narasaraopet Engineering College (NEC) Academic Portal — Supabase PostgreSQL Schema
-- Run this script in your Supabase SQL Editor when connecting a Supabase project.

create table if not exists public.portal_users (
  reg_no text primary key,
  password_hash text not null,
  name text not null,
  role text not null check (role in ('student', 'admin')),
  department text not null,
  section text,
  year text,
  designation text,
  created_at timestamptz not null default now()
);

create table if not exists public.timetables (
  id text primary key,
  department text not null,
  section text not null,
  day text not null,
  period text not null,
  subject_code text not null,
  subject_name text not null,
  faculty_name text not null,
  room text not null,
  updated_by text not null,
  updated_at timestamptz not null default now(),
  unique (department, section, day, period)
);

create table if not exists public.attendance_records (
  id text primary key,
  reg_no text not null references public.portal_users(reg_no) on delete cascade,
  student_name text not null,
  department text not null,
  section text not null,
  date text not null,
  subject_code text not null,
  subject_name text not null,
  period text not null,
  status text not null check (status in ('Present', 'Absent')),
  marked_by text not null,
  updated_at timestamptz not null default now(),
  unique (reg_no, date, period)
);

create table if not exists public.exam_marks (
  id text primary key,
  reg_no text not null references public.portal_users(reg_no) on delete cascade,
  student_name text not null,
  department text not null,
  section text not null,
  semester text not null,
  exam_type text not null,
  subject_code text not null,
  subject_name text not null,
  credits integer not null default 3,
  internal_marks integer not null,
  external_marks integer not null,
  total_marks integer not null,
  grade text not null,
  result_status text not null check (result_status in ('Pass', 'Fail')),
  published_by text not null,
  published_at timestamptz not null default now(),
  unique (reg_no, semester, exam_type, subject_code)
);

create table if not exists public.certificates (
  id text primary key,
  reg_no text not null references public.portal_users(reg_no) on delete cascade,
  student_name text not null,
  department text not null,
  section text,
  title text not null,
  category text not null,
  issuer text not null,
  issue_date text not null,
  credential_id text not null,
  file_name text,
  file_type text,
  file_data_url text,
  uploaded_by text not null,
  created_at timestamptz not null default now()
);
