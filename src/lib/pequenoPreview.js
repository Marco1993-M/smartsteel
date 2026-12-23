// Development preview only. Blobs stay in IndexedDB, outside CRM and Supabase.
let connection
function database() {
  return connection ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("pequeno-local-preview", 1)
    req.onupgradeneeded = () => req.result.createObjectStore("records", {keyPath:"id"})
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function records(...rows) {
  const db = await database()
  return new Promise((resolve,reject)=>{
    const tx = db.transaction("records",rows.length?"readwrite":"readonly")
    const store = tx.objectStore("records")
    const query = rows.length ? null : store.getAll()
    for (const row of rows) store.put(row)
    tx.oncomplete = ()=>resolve(query?.result)
    tx.onabort = ()=>reject(tx.error)
  })
}
export async function openPreview(){
  const rows = await records()
  if(rows.length) return rows
  const samples = [
    ["Marloth","Marloth Park","Mpumalanga",96],
    ["Bot Rivier","Bot Rivier Studio","Western Cape",""],
    ["8VH","8VH Residence","",""],
  ]
  const seed = samples.flatMap(([name,title,location,floorArea],i)=>[
    {id:"client-"+i,kind:"client",name},
    {id:"project-"+i,created:Date.now(),kind:"project",name:title,clientId:"client-"+i,location,floorArea,status:"Concept"}
  ])
  await records(...seed)
  return seed
}
