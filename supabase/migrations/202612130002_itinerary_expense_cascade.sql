-- Deleting an itinerary now permanently removes its linked expenses in the
-- same transaction. Unlinked expenses and other trips are unaffected.
alter table public.expenses
  drop constraint expenses_trip_id_itinerary_id_fkey;

alter table public.expenses
  add constraint expenses_trip_id_itinerary_id_fkey
  foreign key (trip_id,itinerary_id)
  references public.itineraries(trip_id,id)
  on delete cascade;
