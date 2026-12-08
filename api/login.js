import {createClient} from '@supabase/supabase-js';
import {createHmac, timingSafeEqual, createHash} from 'node:crypto';
const email='agenda-privada@entre-dias.example.com';
const digest=v=>createHash('sha256').update(v).digest();
const equal=(a,b)=>timingSafeEqual(digest(a),digest(b));
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).end();
 const e=process.env;
 if(!e.APP_USERNAME||!e.APP_PASSWORD||e.APP_PASSWORD.length<16||!e.SUPABASE_URL||!e.SUPABASE_SECRET_KEY||!e.SUPABASE_PUBLISHABLE_KEY)return res.status(503).json({error:'Login ainda não configurado.'});
 const {username,password}=req.body||{};
 if(typeof username!=='string'||typeof password!=='string'||username.length>128||password.length>512)return res.status(400).json({error:'Credenciais inválidas.'});
 const valid=equal(username.trim(),e.APP_USERNAME)&equal(password,e.APP_PASSWORD);
 const derive=(u,p)=>createHmac('sha256',e.SUPABASE_SECRET_KEY).update(JSON.stringify(['entre-dias-v11',u,p])).digest('hex');
 const internal=derive(username.trim(),password);
 const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
 try{
 const client=createClient(e.SUPABASE_URL,e.SUPABASE_PUBLISHABLE_KEY,opts);
 let result=await client.auth.signInWithPassword({email,password:internal});
 if(!valid)return res.status(result.error?.status===429?429:401).json({error:'Usuário ou senha incorretos.'});
 if(result.error?.status===429)return res.status(429).json({error:'Muitas tentativas. Tente novamente mais tarde.'});
 if(result.error?.code==='invalid_credentials'){
 const admin=createClient(e.SUPABASE_URL,e.SUPABASE_SECRET_KEY,opts);
 const created=await admin.auth.admin.createUser({email,password:internal,email_confirm:true,app_metadata:{entre_dias_private:true}});
 if(created.error){
 // Never adopt or overwrite an existing unrelated account. Rotation is a deliberate admin action.
 if(!['email_exists','user_already_exists'].includes(created.error.code))return res.status(503).json({error:'Não foi possível preparar a conta privada.'});
 }
 result=await client.auth.signInWithPassword({email,password:internal});
 }
 const s=result.data?.session;
 if(result.error||!s||result.data.user?.app_metadata?.entre_dias_private!==true)return res.status(503).json({error:'Não foi possível abrir a conta privada. Confira a configuração do servidor.'});
 return res.status(200).json({access_token:s.access_token,refresh_token:s.refresh_token});
 }catch{return res.status(503).json({error:'Conexão temporariamente indisponível.'});}
}
