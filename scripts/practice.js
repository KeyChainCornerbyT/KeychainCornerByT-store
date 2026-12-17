// Offline sample only. Use a single IndexedDB read/write transaction per operation.
const practice=new Promise((resolve,reject)=>{
 const req=indexedDB.open('keychain-practice-v2-'+location.pathname,1)
 req.onupgradeneeded=()=>req.result.createObjectStore('shop')
 req.onsuccess=()=>resolve(req.result)
 req.onerror=()=>reject(Error('Allow browser storage for the practice shop.'))
})
async function api(route,b={},slot=1){
 const db=await practice
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('shop','readwrite'),s=tx.objectStore('shop'),r=s.get(slot)
  let result
  tx.oncomplete=()=>resolve(result)
  tx.onabort=()=>reject(Error('Unable to save. Check browser storage.'))
  r.onsuccess=()=>{
   try{
    const data=r.result||{orders:[],products:seeds.map(([id,sku,name,description,style,price,stock,low,alt],i)=>({id,sku,name,description,style,price,stock,low,photos:[{src:'sample'+i,alt}],revision:1}))}
    const {products,orders}=data,find=id=>products.find(p=>p.id===id),t=Math.floor(Date.now()/1000)
    function finish(o,state){
     if(o.state!=='reserved')return
     o.state=state
     if(state!=='paid')for(const l of o.lines){find(l.id).stock+=l.qty;find(l.id).revision++}
    }
    for(const o of orders)if(o.expires<=t)finish(o,'expired')
    if(route==='catalog'||route==='inventory')result={products:products.filter(p=>route==='inventory'||!p.archived),mode:'demo',seller:true,local:true}
    if(route==='orders')result=orders
    if(route==='save'){
     if(products.some(p=>p.id!==b.id&&p.sku.toUpperCase()===b.sku.toUpperCase()))throw Error('SKU already exists. Choose another SKU.')
     const old=find(b.id)
     if(old&&old.revision!==b.revision)throw Error('Stock changed. Reopen the product.')
     const p={...b,id:b.id||crypto.randomUUID(),revision:(b.revision||0)+1}
     if(old)Object.assign(old,p);else products.push(p)
     result={id:p.id}
    }
    if(route==='checkout'){
     const lines=b.items.map(({id,qty,price})=>{
      const p=find(id)
      if(!p||p.archived||p.price!==price||p.stock<qty||qty<1||!Number.isInteger(qty))throw Object.assign(Error('Stock or price changed. Review your cart.'),{status:409})
      p.stock-=qty;p.revision++
      return {id,qty,price,name:p.name,sku:p.sku}
     })
     const id=crypto.randomUUID(),subtotal=lines.reduce((n,l)=>n+l.qty*l.price,0),tax=Math.round(subtotal*.08)
     orders.unshift({id,lines,subtotal,tax,shipping:450,total:subtotal+tax+450,created:t,expires:t+1860,state:'reserved',provider:'demo'})
     result={id}
    }
    if(route==='receipt'){
     result=orders.find(o=>o.id===b.id)
     if(!result)throw Error('Order not found in this browser.')
     if(b.action)finish(result,b.action)
    }
    if(route==='discard')s.delete(slot)
    else if(!r.result||!['catalog','inventory','orders'].includes(route)||r.result.orders.some(o=>o.expires<=t))s.put(data,slot)
   }catch(err){reject(err);tx.abort()}
  }
 })
}

// Isolated exercises use the same transactions as the practice checkout.
async function demonstration(){
 const slot=crypto.randomUUID()
 const run=(route,body)=>api(route,body,slot)
 const stock=async()=>(await run('catalog')).products.find(p=>p.id==='tide').stock
 const cart={items:[{id:'tide',price:1200,qty:1}]}
 try{
  const initial=await stock()
  const race=await Promise.allSettled([run('checkout',cart),run('checkout',cart)])
  const winner=race.findIndex(x=>x.status==='fulfilled')
  if(initial!==1||winner<0||race[1-winner].reason?.status!==409||await stock()!==0)throw Error('Last item test failed.')
  const id=race[winner].value.id
  const declined=await run('receipt',{id,action:'failed'})
  await run('receipt',{id,action:'failed'})
  if(declined.state!=='failed'||await stock()!==1)throw Error('Stock return failed.')
  const retry=await run('checkout',cart)
  const payment={id:retry.id,action:'paid'}
  const receipt=await run('receipt',payment)
  await run('receipt',payment)
  if(receipt.state!=='paid'||receipt.total!==1746||await stock()!==0||(await run('orders')).length!==2)throw Error('Sale test failed.')
  return ['Two shoppers requested the only Ocean Swirl. Shopper '+(winner+1)+' reserved it. Shopper '+(2-winner)+' received a stock warning. Zero remained.',
   'Payment failed. One returned to stock. Repeating the failure left exactly one available.',
   'The next checkout succeeded. The item cost $12.00, shipping was $4.50 and sample tax was $0.96. Total $17.46. Repeating the confirmation left one paid order and zero available.']
 }finally{await run('discard')}
}

