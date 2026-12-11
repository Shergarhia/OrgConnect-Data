import {db} from '../lib/platform.js';
export const access='user';
export const methods=['POST'];
export default async function(req,res){
 const email=String(req.user.email||'').trim().toLowerCase();
 if(email!=='kulvinder.diet@gmail.com')return res.status(403).json({error:'This account is not authorized for initial OrgConnect Super Admin setup.'});
 await db.query('INSERT INTO platform_super_admins(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING',[req.user.id]);
 return res.json({ok:true,role:'super_admin'});
}