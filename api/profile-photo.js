import {db,storage,auth} from '../lib/platform.js';
export const access='public';
export const methods=['GET'];
export default async function(req,res){
 const target=String(req.query.user_id||'').trim();
 if(!target)return res.status(400).send('Profile ID is required.');
 const viewer=await auth.getUser(req);
 const p=await db.query('SELECT user_id,profile_visibility FROM profiles WHERE user_id=$1 LIMIT 1',[target]);
 if(!p.rowCount)return res.status(404).send('Profile not found.');
 if(p.rows[0].profile_visibility!=='public'&&viewer?.id!==target)return res.status(404).send('Profile photo is not public.');
 const f=await db.query("SELECT storage_key FROM uploads WHERE user_id=$1 AND document_type='profile_photo' ORDER BY created_at DESC,id DESC LIMIT 1",[target]);
 if(!f.rowCount)return res.status(404).send('Profile photo not found.');
 const url=await storage.url(f.rows[0].storage_key);
 return res.redirect(302,url);
}