const M=globalThis.__fs||(globalThis.__fs=new Map())
const j=(a)=>a.map(x=>typeof x==='string'?x:x.uri).join('/')
export class File{constructor(...a){this.uri=j(a)}get exists(){return M.has(this.uri)}get size(){return M.get(this.uri)?.length??0}create(){M.set(this.uri,new Uint8Array())}delete(){M.delete(this.uri)}writeSync(t){M.set(this.uri,new TextEncoder().encode(t))}async text(){return new TextDecoder().decode(M.get(this.uri))}open(){const f=this;return{offset:0,get size(){return f.size},writeBytesSync(b){const o=M.get(f.uri),n=new Uint8Array(this.offset+b.length);n.set(o);n.set(b,this.offset);M.set(f.uri,n)},close(){}}}}
export class Directory{constructor(...a){this.uri=j(a)}get exists(){return [...M.keys()].some(k=>k.startsWith(this.uri+'/'))}create(){}delete(){for(const k of [...M.keys()])if(k.startsWith(this.uri+'/'))M.delete(k)}}
export const FileMode={ReadWrite:'rw',ReadOnly:'r'}, Paths={document:{uri:'doc'},cache:{uri:'tmp'},availableDiskSpace:1e12}
