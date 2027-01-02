// Small ZIP writer and reader shared by the XLSX export and the backup file.
// Plain ZIP only (no ZIP64), so a file stays below 4 GB and 65,535 entries.
const LIMIT=0xffffffff,encoder=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=bytes=>{let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;};
const pipe=async(bytes,stream)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function compressed(bytes){
 if(typeof CompressionStream!=='function')return {bytes,method:0};
 try{const zlib=await pipe(bytes,new CompressionStream('deflate'));
  if(zlib.length>6&&!(zlib[1]&32)&&zlib.length-6<bytes.length)return {bytes:zlib.slice(2,-4),method:8};
 }catch{}
 return {bytes,method:0};
}
// Each finished entry is handed to the browser as a Blob, so a large file does
// not stay in the page's memory while the next ones are added.
export function zipWriter(){
 const parts=[],central=[];let offset=0,count=0,directorySize=0;
 return {
  async add(path,raw){
   const name=encoder.encode(path),data=await compressed(raw),crc=crc32(raw),header=new Uint8Array(30),h=new DataView(header.buffer);
   h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(8,data.method,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,data.bytes.length,true);h.setUint32(22,raw.length,true);h.setUint16(26,name.length,true);
   const entry=new Uint8Array(46),e=new DataView(entry.buffer);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(10,data.method,true);e.setUint16(14,0x21,true);e.setUint32(16,crc,true);e.setUint32(20,data.bytes.length,true);e.setUint32(24,raw.length,true);e.setUint16(28,name.length,true);e.setUint32(42,offset,true);
   offset+=header.length+name.length+data.bytes.length;directorySize+=entry.length+name.length;count++;
   if(offset+directorySize+22>LIMIT||count>65535)throw Error('Dữ liệu vượt giới hạn 4 GB của một file ZIP.');
   parts.push(new Blob([header,name,data.bytes]));central.push(entry,name);
  },
  finish(type){
   const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,directorySize,true);v.setUint32(16,offset,true);
   return new Blob([...parts,...central,end],{type});
  },
 };
}
const view=async blob=>new DataView(await blob.arrayBuffer());
// Lists the entries without loading them; bytes() reads one and checks it
// against its recorded length and checksum.
export async function unzip(blob){
 const tailStart=Math.max(0,blob.size-65557),tail=await view(blob.slice(tailStart));
 let end=tail.byteLength-22;while(end>=0&&!(tail.getUint32(end,true)===0x06054b50&&end+22+tail.getUint16(end+20,true)===tail.byteLength))end--;
 if(end<0)throw Error('Không phải file ZIP.');
 const count=tail.getUint16(end+10,true),size=tail.getUint32(end+12,true),start=tail.getUint32(end+16,true);
 if(start+size>tailStart+end)throw Error('File ZIP không đầy đủ.');
 const directory=await view(blob.slice(start,start+size)),entries=new Map(),decoder=new TextDecoder();let at=0;
 for(let i=0;i<count;i++){
  if(at+46>directory.byteLength||directory.getUint32(at,true)!==0x02014b50)throw Error('File ZIP không đầy đủ.');
  const method=directory.getUint16(at+10,true),crc=directory.getUint32(at+16,true),packed=directory.getUint32(at+20,true),length=directory.getUint32(at+24,true),nameLength=directory.getUint16(at+28,true),offset=directory.getUint32(at+42,true);
  const name=decoder.decode(new Uint8Array(directory.buffer,at+46,nameLength));
  at+=46+nameLength+directory.getUint16(at+30,true)+directory.getUint16(at+32,true);
  entries.set(name,{name,size:length,async bytes(){
   const header=await view(blob.slice(offset,offset+30)),from=offset+30+header.getUint16(26,true)+header.getUint16(28,true);
   let bytes=new Uint8Array(await blob.slice(from,from+packed).arrayBuffer());
   if(method===8)bytes=await pipe(bytes,new DecompressionStream('deflate-raw'));
   else if(method!==0)throw Error('Kiểu nén chưa được hỗ trợ.');
   if(bytes.length!==length||crc32(bytes)!==crc)throw Error('Dữ liệu không khớp mã kiểm tra.');
   return bytes;
  }});
 }
 return entries;
}
