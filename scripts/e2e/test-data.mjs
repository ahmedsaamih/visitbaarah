import pg from "pg";
const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();
const H="https://wxjyakkmp6mrobzz.public.blob.vercel-storage.com/panoramic-aerial-view-of-mangroves-baarah-maldives-laccadive-sea-AAEF12644.jpg";
await c.query("insert into settings(key,value,\"group\") values('hero_image_url',$1,'general') on conflict do nothing",[H]);
if(process.argv[2]==="live"){
 await c.query("insert into businesses(name,slug,business_type,short_description,address,is_featured) values('Kaaminee Stay','kaaminee-stay','other','Accommodations','Kaaminee ge',true)");
 await c.query("insert into cultural_events(name,slug,category,period,short_description) values('Bodu Eid','bodu-eid','Festival','Eid al-Adha','Three days of drums, masks and shared meals.')");
}else{
 await c.query("insert into settings(key,value,\"group\") values('about_image_url',$1,'general'),('dining_image_url',$1,'general'),('social_instagram_url','instagram.com/visitbaarah','social') on conflict(key) do update set value=excluded.value",[H]);
 await c.query("update businesses set cover_photo_url=$1, address='Harbour road', connect_links='[{\"type\":\"whatsapp\",\"value\":\"6500101\"},{\"type\":\"instagram\",\"value\":\"@baarahview\"}]' where slug='baarah-view-guesthouse'",[H]);
 const g=(await c.query("select id from businesses where slug='baarah-view-guesthouse'")).rows[0].id;
 const rt=(await c.query("insert into room_types(business_id,name,slug,base_price,max_guests,bed_type,size,amenities,short_description) values($1,'Lagoon Double','ld',80,2,'King','28 sqm','[\"Air conditioning\",\"Wi-Fi\"]','Looks over the lagoon.') returning id",[g])).rows[0].id;
 const r2=(await c.query("insert into room_types(business_id,name,slug,base_price,max_guests) values($1,'Family Room','fr',120,4) returning id",[g])).rows[0].id;
 await c.query("insert into rooms(business_id,room_number,room_type_id) values($1,'101',$2)",[g,rt]);
 for(const [t,k,i] of [["room_type","room_type_id",rt],["business","business_id",g],["business","business_id",g]]) await c.query(`insert into media(url,entity_type,entity_id,${k}) values($1,$2,$3,$3)`,[H+(t==="business"?"?v="+Math.random():""),t,i]);
 for(let i=0;i<7;i++)await c.query("insert into media(url,entity_type,entity_id) values($1,'gallery',0)",[H]);
 await c.query("insert into media(url,entity_type,entity_id,tour_id) select $1,'tour',id,id from tours limit 2",[H]);
}
await c.end();
