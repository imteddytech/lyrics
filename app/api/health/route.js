export const runtime='nodejs';
export async function GET(){return Response.json({ok:true,service:'lyricode',chunkSeconds:15,modes:['clip']});}
