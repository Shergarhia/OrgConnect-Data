import {db,storage} from '../lib/platform.js';
export const access='user';
export const methods=['GET','DELETE'];
export default async function(req,res){
 const uid=req.user.id;
 if(req.method==='GET'){
  const r=await db.query('SELECT id,academic_item_id,original_filename,content_type,byte_size,document_type,visibility,created_at,storage_key FROM uploads WHERE user_id=$1 AND document_type<>$2 ORDER BY created_at DESC',[uid,'profile_photo']);
  return res.json({files:await Promise.all(r.rows.map(async x=>({id:x.id,academic_item_id:x.academic_item_id,original_filename:x.original_filename,content_type:x.content_type,byte_size:x.byte_size,document_type:x.document_type,visibility:x.visibility,created_at:x.created_at,url:await storage.url(x.storage_key)})))});
 }
 const id=Number((req.body||{}).id);
 if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid file.'});
 const r=await db.query('DELETE FROM uploads WHERE id=$1 AND user_id=$2 AND document_type<>$3 RETURNING storage_key',[id,uid,'profile_photo']);
 if(!r.rowCount)return res.status(404).json({error:'File not found.'});
 await storage.del(r.rows[0].storage_key);
 return res.json({ok:true});
}