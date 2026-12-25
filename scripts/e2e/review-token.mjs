import http from "http";import pg from "pg";const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();
http.createServer(async(q,s)=>{const r=await c.query("select review_token as token from testimonials where booking_id=$1",[+q.url.slice(1)]);s.end(JSON.stringify(r.rows[0]||{}))}).listen(3999,"127.0.0.1");
