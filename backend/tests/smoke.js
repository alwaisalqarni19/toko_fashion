process.env.GEMINI_API_KEY=''; // tes 'chatbot tanpa key' harus tetap 503 walau .env sudah diisi
process.env.SUPABASE_URL='http://127.0.0.1:9'; process.env.SUPABASE_KEY='x'; process.env.JWT_SECRET='rahasia-uji';
process.env.MIDTRANS_SERVER_KEY='SB-Mid-server-uji';
const jwt=require('jsonwebtoken'); const crypto=require('crypto');
const sb=require('../src/config/supabase'); const sbAsli=sb.from.bind(sb); // tes offline: pengecekan peran admin ke DB dijawab palsu
sb.from=(t)=>t==='users'?{select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'admin'},error:null})})})}:sbAsli(t);
const app=require('../index.js');
const s=app.listen(0, async()=>{
  const b='http://127.0.0.1:'+s.address().port; let gagal=0;
  const t=async(nama,url,opt,harap)=>{const r=await fetch(b+url,opt);const j=await r.json().catch(()=>({}));const ok=r.status===harap;if(!ok)gagal++;console.log(ok?'OK  ':'GAGAL',r.status,nama,ok?'':JSON.stringify(j));};
  const H=(tok,m='GET',body)=>({method:m,headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});
  const pembeli=jwt.sign({id:1,role:'pembeli',email:'a@b.c',nama:'A'},'rahasia-uji');
  const admin=jwt.sign({id:2,role:'admin',email:'ad@b.c',nama:'Ad'},'rahasia-uji');
  await t('admin produk tanpa login','/api/admin/produk',H(),401);
  await t('admin produk sbg pembeli','/api/admin/produk',H(pembeli),403);
  await t('admin tambah produk tanpa login','/api/admin/produk',H(null,'POST',{nama:'x'}),401);
  await t('admin hapus tanpa login','/api/admin/produk/abc',H(null,'DELETE'),401);
  await t('admin pesanan sbg pembeli','/api/admin/pesanan',H(pembeli),403);
  await t('admin status status ngawur','/api/admin/pesanan/NT-1/status',H(admin,'PUT',{status:'x'}),422);
  await t('pesanan saya tanpa login','/api/pesanan/saya',H(),401);
  await t('buat pesanan isian kosong','/api/pesanan',H(null,'POST',{}),422);
  await t('buat pesanan hp salah','/api/pesanan',H(null,'POST',{nama:'Budi',alamat:'Jl Mawar 5',hp:'12',metode:'COD',items:[{id:'a',ukuran:'M',jumlah:1}]}),422);
  await t('bayar tanpa login','/api/pembayaran',H(null,'POST',{nomor:'x'}),401);
  await t('notifikasi tanpa signature','/api/pembayaran/notifikasi',H(null,'POST',{order_id:'NT-1'}),400);
  await t('notifikasi signature palsu','/api/pembayaran/notifikasi',H(null,'POST',{order_id:'NT-1',status_code:'200',gross_amount:'1000.00',signature_key:'palsu'}),403);
  await t('ulas tanpa login','/api/produk/a/ulasan',H(null,'POST',{bintang:5}),401);
  await t('ulas bintang salah','/api/produk/a/ulasan',H(pembeli,'POST',{bintang:9}),422);
  await t('kontak isian salah','/api/kontak',H(null,'POST',{nama:'A'}),422);
  await t('favorit tanpa login','/api/favorit',H(),401);
  await t('chatbot tanpa key','/api/chatbot',H(null,'POST',{pesan:'hai'}),503);
  await t('unggah bukan gambar','/api/admin/unggah-gambar',H(admin,'POST',{data:'abc'}),422);
  await t('pengaturan ambang salah','/api/admin/pengaturan',H(admin,'PUT',{ambangStok:-4}),422);
  await t('rute tak ada','/api/ngawur',H(),404);
  await t('login rate limit ada header','/api/auth/masuk',H(null,'POST',{}),422);
  console.log(gagal?`${gagal} GAGAL`:'SEMUA LOLOS'); s.close(); process.exit(gagal?1:0);
});
