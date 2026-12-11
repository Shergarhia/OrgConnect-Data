import {db,storage} from '../lib/platform.js';
export const access='user';
export const methods=['GET'];
export default async function(req,res){
 const id=Number(req.query.id);
 if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Choose an uploaded CV.'});
 const r=await db.query("SELECT storage_key,content_type,byte_size,original_filename FROM uploads WHERE id=$1 AND user_id=$2 AND document_type IN ('cv','resume') LIMIT 1",[id,req.user.id]);
 if(!r.rowCount)return res.status(404).json({error:'Uploaded CV not found.'});
 const row=r.rows[0];
 if(row.byte_size>2*1024*1024)return res.status(413).json({error:'CV file exceeds the 2 MB text-extraction limit. Please upload a smaller PDF or DOCX.'});
 const file=await storage.get(row.storage_key);
 const bytes=file.buffer instanceof Uint8Array?file.buffer:new Uint8Array(file.buffer);
 let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 return res.json({filename:row.original_filename,content_type:row.content_type,base64:btoa(binary)});
}