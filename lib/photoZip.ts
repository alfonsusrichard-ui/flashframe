// Store-only ZIP; no external library or network required.
export async function photoZip(blobs: Blob[]): Promise<Blob> {
  const chunks: BlobPart[] = [], central: BlobPart[] = []; let offset=0, size=0;
  for (let i=0;i<blobs.length;i++) {
    const data=new Uint8Array(await blobs[i].arrayBuffer()), name=new TextEncoder().encode(`foto-${i+1}.jpg`);
    let crc=0xffffffff; for(const b of data){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);} crc=(crc^0xffffffff)>>>0;
    const h=new ArrayBuffer(30),v=new DataView(h);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);
    const c=new ArrayBuffer(46),d=new DataView(c);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);
    chunks.push(h,name.buffer as ArrayBuffer,data.buffer);central.push(c,name.buffer as ArrayBuffer);offset+=30+name.length+data.length;size+=46+name.length;
  }
  const e=new ArrayBuffer(22),v=new DataView(e);v.setUint32(0,0x06054b50,true);v.setUint16(8,blobs.length,true);v.setUint16(10,blobs.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
  return new Blob([...chunks,...central,e],{type:'application/zip'});
}
