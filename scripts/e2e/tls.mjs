import https from "https";import http from "http";import fs from "fs";
https.createServer({key:fs.readFileSync("k.pem"),cert:fs.readFileSync("c.pem")},(q,s)=>{const r=http.request({port:3111,path:q.url,method:q.method,headers:q.headers},x=>{s.writeHead(x.statusCode,x.headers);x.pipe(s)});r.on("error",()=>s.destroy());q.pipe(r)}).listen(3443,"127.0.0.1");
