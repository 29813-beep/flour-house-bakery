/* ==========================================================================
   Flour House Bakery - Initial Seed Data
   ========================================================================== */

window.BAKERY_INITIAL_DATA = {
  products: [
    {
      id: "prod-croissant",
      name: "Croissant",
      thaiName: "ครัวซองต์เนยสดฝรั่งเศส",
      category: "ขนมปัง & เพสตรี้",
      price: 65,
      image: "assets/croissant.jpg",
      description:
        "ครัวซองต์โฮมเมดสูตรเนยสดฝรั่งเศสแท้ รีดแป้งหลายชั้นอย่างพิถีพิถัน จนได้ผิวด้านนอกกรอบสีทองอร่ามและเนื้อในนุ่มชุ่มเนยเป็นโพรงรังผึ้ง หอมกรุ่นทุกเช้า",
      ingredients: "แป้งสาลีฝรั่งเศส, เนยสดแท้ 82%, นมสด, ยีสต์ธรรมชาติ",
      featured: true,
      bestSeller: true,
      rating: 4.9,
      reviews: 128
    },
    {
      id: "prod-butter-bread",
      name: "Butter Bread",
      thaiName: "ขนมปังเนยสดโฮมเมด",
      category: "ขนมปัง & เพสตรี้",
      price: 45,
      image: "assets/butter-bread.jpg",
      description:
        "ขนมปังเนยสดเนื้อนุ่มฟูละลายในปาก หอมกลิ่นเนยแท้และนมสดอ่อน ๆ อบสดใหม่ทุกวัน ทานเปล่า ๆ ก็อร่อย หรือทานคู่กับแยมและกาแฟยามเช้าก็ลงตัว",
      ingredients: "แป้งขนมปังพรีเมียม, เนยจืดแท้, วิปปิ้งครีม, น้ำผึ้งดอกไม้ป่า",
      featured: false,
      bestSeller: true,
      rating: 4.8,
      reviews: 94
    },
    {
      id: "prod-cookie",
      name: "Cookie",
      thaiName: "ซอฟต์คุกกี้ช็อกโกแลตชิพ",
      category: "คุกกี้ & บราวนี่",
      price: 40,
      image: "assets/cookie.jpg",
      description:
        "คุกกี้โฮมเมดชิ้นหนา กรอบนอกนุ่มหนึบด้านใน อัดแน่นด้วยดาร์กช็อกโกแลตชิพเข้มข้นและวานิลลาแท้ หวานกำลังดี หอมเนยตั้งแต่เปิดกล่อง",
      ingredients: "ดาร์กช็อกโกแลต 70%, เนยสด, น้ำตาลทรายแดงออร์แกนิก, ฝักวานิลลา",
      featured: true,
      bestSeller: true,
      rating: 4.9,
      reviews: 156
    },
    {
      id: "prod-cupcake",
      name: "Cupcake",
      thaiName: "คัพเค้กครีมสดโบว์พาสเทล",
      category: "เค้ก & คัพเค้ก",
      price: 50,
      image: "assets/cupcake.jpg",
      description:
        "คัพเค้กวานิลลาเนื้อนุ่มชุ่มฉ่ำ บีบครีมสดสตรอว์เบอร์รีสีชมพูพาสเทลละมุนลิ้น ตกแต่งด้วยโบว์ฟองดองต์และดอกไม้กินได้สุดน่ารัก เหมาะเป็นของขวัญทุกโอกาส",
      ingredients: "สปันจ์วานิลลา, บัตเตอร์ครีมนมสด, ซอสสตรอว์เบอร์รีโฮมเมด",
      featured: true,
      bestSeller: true,
      rating: 5.0,
      reviews: 142
    },
    {
      id: "prod-brownie",
      name: "Brownie",
      thaiName: "ดาร์กช็อกโกแลตฟัดจ์บราวนี่",
      category: "คุกกี้ & บราวนี่",
      price: 55,
      image: "assets/brownie.jpg",
      description:
        "บราวนี่เนื้อฟัดจ์หนึบเข้มข้นจากดาร์กช็อกโกแลตเบลเยียมแท้ หน้ากรอบฟิล์มสวย หวานน้อย หอมโกโก้เน้น ๆ เต็มคำสำหรับคนรักช็อกโกแลต",
      ingredients: "ช็อกโกแลตเบลเยียม 72%, ผงโกโก้ดัตช์, เนยแท้, ไข่ไก่ออร์แกนิก",
      featured: false,
      bestSeller: true,
      rating: 4.9,
      reviews: 112
    },
    {
      id: "prod-cake-slice",
      name: "Cake Slice",
      thaiName: "เค้กสตรอว์เบอร์รีครีมสด",
      category: "เค้ก & คัพเค้ก",
      price: 70,
      image: "assets/cake-slice.jpg",
      description:
        "เค้กสปันจ์วานิลลาเนื้อเบาฟูสลับชั้นวิปปิ้งครีมนมสดฮอกไกโดและสตรอว์เบอร์รีสดลูกโต รสชาติหวานหอมสดชื่น ละมุนใจทุกคำที่ตัก",
      ingredients: "วิปปิ้งครีมนมสดแท้, สตรอว์เบอร์รีสด, สปันจ์เค้กวานิลลา",
      featured: true,
      bestSeller: false,
      rating: 4.9,
      reviews: 87
    }
  ],

  sampleOrders: [
    {
      id: "FHB-2026001",
      createdAt: "2026-11-30T08:15:00+07:00",
      customerName: "คุณพิมพ์ชนก แสนสุข",
      phone: "089-456-7890",
      deliveryMethod: "จัดส่งถึงบ้าน",
      address: "55/12 ซอยทองหล่อ 13 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110",
      paymentMethod: "โอนเงิน / PromptPay",
      note: "เขียนการ์ดว่า Happy Morning ค่ะ",
      items: [
        { productId: "prod-croissant", name: "Croissant", thaiName: "ครัวซองต์เนยสดฝรั่งเศส", category: "ขนมปัง & เพสตรี้", price: 65, quantity: 2, image: "assets/croissant.jpg" },
        { productId: "prod-cupcake", name: "Cupcake", thaiName: "คัพเค้กครีมสดโบว์พาสเทล", category: "เค้ก & คัพเค้ก", price: 50, quantity: 4, image: "assets/cupcake.jpg" }
      ],
      subtotal: 330,
      shipping: 0,
      total: 330,
      status: "สำเร็จแล้ว",
      userEmail: "demo@flourhouse.com"
    },
    {
      id: "FHB-2026002",
      createdAt: "2026-11-30T08:45:00+07:00",
      customerName: "คุณณัฐพล ใจดี",
      phone: "081-222-3344",
      deliveryMethod: "รับที่ร้าน",
      address: "รับสินค้าหน้าร้าน Flour House Bakery (ซอยสุขุมวิท 49)",
      paymentMethod: "เก็บเงินปลายทาง",
      note: "",
      items: [
        { productId: "prod-cake-slice", name: "Cake Slice", thaiName: "เค้กสตรอว์เบอร์รีครีมสด", category: "เค้ก & คัพเค้ก", price: 70, quantity: 2, image: "assets/cake-slice.jpg" },
        { productId: "prod-brownie", name: "Brownie", thaiName: "ดาร์กช็อกโกแลตฟัดจ์บราวนี่", category: "คุกกี้ & บราวนี่", price: 55, quantity: 2, image: "assets/brownie.jpg" }
      ],
      subtotal: 250,
      shipping: 0,
      total: 250,
      status: "กำลังเตรียมสินค้า",
      userEmail: null
    }
  ],

  sampleMessages: [
    {
      id: "MSG-101",
      createdAt: "2026-11-30T08:05:00+07:00",
      name: "คุณอลิสา",
      phone: "086-999-1122",
      topic: "สั่งทำเค้กพิเศษ",
      message: "สอบถามสั่งทำเค้กวันเกิดขนาด 2 ปอนด์ ธีมชมพูพาสเทล + น้องหมี สำหรับวันเสาร์นี้ค่ะ"
    }
  ]
};
