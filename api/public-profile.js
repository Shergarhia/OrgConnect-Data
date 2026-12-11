import {db,auth,storage} from '../lib/platform.js';
export const access='public';
export const methods=['GET'];
export default async function(req,res){
 const target=String(req.query.user_id||'').trim();if(!target)return res.status(400).json({error:'Profile ID is required.'});
 const viewer=await auth.getUser(req);
 const r=await db.query("SELECT user_id,full_name,headline,institution,department,designation,location,about,avatar_url,website,linkedin_url,skills,research_interests,profile_visibility,account_type FROM profiles WHERE user_id=$1 LIMIT 1",[target]);
 if(!r.rowCount)return res.status(404).json({error:'Profile not found.'});
 const p=r.rows[0],isOwner=viewer?.id===target;
 if(p.profile_visibility!=='public'&&!isOwner)return res.status(404).json({error:'This profile is not publicly available.'});
 const photo=await db.query("SELECT storage_key FROM uploads WHERE user_id=$1 AND document_type='profile_photo' ORDER BY created_at DESC,id DESC LIMIT 1",[target]);
 if(photo.rowCount)p.avatar_url=await storage.url(photo.rows[0].storage_key);
 const items=await db.query("SELECT item_type,title,details,verification_status FROM academic_items WHERE user_id=$1 AND visibility='public' ORDER BY created_at DESC LIMIT 100",[target]);
 const groups=await db.query("SELECT c.name AS community_name,g.name AS group_name FROM group_memberships gm JOIN community_groups g ON g.id=gm.group_id JOIN communities c ON c.id=g.community_id WHERE gm.user_id=$1 ORDER BY c.name,g.name LIMIT 30",[target]);
 return res.json({profile:p,portfolio:items.rows,groups:groups.rows});
}