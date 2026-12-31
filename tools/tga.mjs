import fs from "fs"; import sharp from "sharp";
/** Reads an uncompressed or RLE 24/32-bit TGA to top-down RGBA. */
export function tga(file){const b=fs.readFileSync(file);const type=b[2],w=b.readUInt16LE(12),h=b.readUInt16LE(14),bpp=b[16]>>3,top=b[17]&32;let p=18+b[0];const out=Buffer.alloc(w*h*4);
 const put=(i,o)=>{let y=Math.floor(i/w),x=i%w;if(!top)y=h-1-y;const d=(y*w+x)*4;out[d]=b[o+2];out[d+1]=b[o+1];out[d+2]=b[o];out[d+3]=bpp===4?b[o+3]:255};
 if(type===2){for(let i=0;i<w*h;i++)put(i,p+i*bpp)}else if(type===10){let i=0;while(i<w*h){const c=b[p++],n=(c&127)+1;if(c&128){for(let k=0;k<n;k++)put(i++,p);p+=bpp}else for(let k=0;k<n;k++){put(i++,p);p+=bpp}}}else throw new Error("type "+type+" "+file);
 return{data:out,w,h}}
export const img=(t)=>sharp(t.data,{raw:{width:t.w,height:t.h,channels:4}});
