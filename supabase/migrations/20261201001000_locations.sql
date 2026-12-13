begin;

create table public.mp_districts (
  name text primary key,
  hindi_name text not null unique
);
alter table public.mp_districts enable row level security;
revoke all on public.mp_districts from public, anon, authenticated;
grant select on public.mp_districts to anon, authenticated;
create policy districts_public on public.mp_districts for select to anon, authenticated using (true);

insert into public.mp_districts (name, hindi_name) values
  ('Agar Malwa', 'आगर मालवा'),
  ('Alirajpur', 'आलीराजपुर'),
  ('Anuppur', 'अनूपपुर'),
  ('Ashoknagar', 'अशोक नगर'),
  ('Barwani', 'बड़वानी'),
  ('Balaghat', 'बालाघाट'),
  ('Betul', 'बैतूल'),
  ('Bhind', 'भिण्ड'),
  ('Bhopal', 'भोपाल'),
  ('Burhanpur', 'बुरहानपुर'),
  ('Chhatarpur', 'छतरपुर'),
  ('Chhindwara', 'छिंदवाड़ा'),
  ('Damoh', 'दमोह'),
  ('Datia', 'दतिया'),
  ('Dewas', 'देवास'),
  ('Dhar', 'धार'),
  ('Dindori', 'डिंडोरी'),
  ('Guna', 'गुना'),
  ('Gwalior', 'ग्वालियर'),
  ('Harda', 'हरदा'),
  ('Indore', 'इंदौर'),
  ('Jabalpur', 'जबलपुर'),
  ('Jhabua', 'झाबुआ'),
  ('Katni', 'कटनी'),
  ('Khandwa', 'खंडवा'),
  ('Khargone', 'खरगोन'),
  ('Maihar', 'मैहर'),
  ('Mandla', 'मंडला'),
  ('Mandsaur', 'मंदसौर'),
  ('Mauganj', 'मऊगंज'),
  ('Morena', 'मुरैना'),
  ('Narmadapuram', 'नर्मदापुरम'),
  ('Narsinghpur', 'नरसिंहपुर'),
  ('Neemuch', 'नीमच'),
  ('Niwari', 'निवाड़ी'),
  ('Pandhurna', 'पांढुर्णा'),
  ('Panna', 'पन्ना'),
  ('Raisen', 'रायसेन'),
  ('Rajgarh', 'राजगढ़'),
  ('Ratlam', 'रतलाम'),
  ('Rewa', 'रीवा'),
  ('Sagar', 'सागर'),
  ('Satna', 'सतना'),
  ('Sehore', 'सीहोर'),
  ('Seoni', 'सिवनी'),
  ('Shahdol', 'शहडोल'),
  ('Shajapur', 'शाजापुर'),
  ('Sheopur', 'श्योपुर'),
  ('Shivpuri', 'शिवपुरी'),
  ('Sidhi', 'सीधी'),
  ('Singrauli', 'सिंगरौली'),
  ('Tikamgarh', 'टीकमगढ़'),
  ('Ujjain', 'उज्जैन'),
  ('Umaria', 'उमरिया'),
  ('Vidisha', 'विदिशा');

alter table public.mandis add constraint mandis_mp_district_fk foreign key (district) references public.mp_districts(name) not valid;
alter table public.farmer_profiles add constraint farmer_profiles_mp_district_fk foreign key (district) references public.mp_districts(name) not valid;
alter table public.seed_listings add constraint seed_listings_mp_district_fk foreign key (district) references public.mp_districts(name) not valid;
alter table public.shops add constraint shops_mp_district_fk foreign key (district) references public.mp_districts(name) not valid;

commit;
