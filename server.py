"""
Flour House Bakery - Full-Stack Web Server & SQLite Database Backend
Zero external dependencies (Python 3.11+ Standard Library: ThreadingHTTPServer + sqlite3)
"""

import base64
import hashlib
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import time
from datetime import datetime, timezone, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
UPLOAD_DIR = os.path.join(BASE_DIR, "assets", "uploads")
DB_PATH = os.path.join(DATA_DIR, "flour_house.db")

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)

BKK_TZ = timezone(timedelta(hours=7))


def now_iso():
    return datetime.now(BKK_TZ).isoformat(timespec="seconds")


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def hash_password(password: str, salt: str | None = None):
    if not salt:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return dk.hex(), salt


def verify_password(password: str, stored_hash: str, salt: str) -> bool:
    dk, _ = hash_password(password, salt)
    return secrets.compare_digest(dk, stored_hash)


def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT DEFAULT '',
            address TEXT DEFAULT '',
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'member',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            thai_name TEXT NOT NULL,
            category TEXT NOT NULL,
            price INTEGER NOT NULL,
            image TEXT NOT NULL,
            description TEXT NOT NULL,
            ingredients TEXT DEFAULT '',
            featured INTEGER NOT NULL DEFAULT 0,
            best_seller INTEGER NOT NULL DEFAULT 0,
            rating REAL NOT NULL DEFAULT 5.0,
            reviews INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            customer_name TEXT NOT NULL,
            phone TEXT NOT NULL,
            delivery_method TEXT NOT NULL,
            address TEXT NOT NULL,
            payment_method TEXT NOT NULL,
            note TEXT DEFAULT '',
            subtotal INTEGER NOT NULL,
            shipping INTEGER NOT NULL,
            total INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'รอดำเนินการ',
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id TEXT NOT NULL,
            product_id TEXT,
            name TEXT NOT NULL,
            thai_name TEXT NOT NULL,
            category TEXT NOT NULL,
            price INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            image TEXT NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            topic TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """
    )

    # Seed users if empty
    if cur.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        demo_hash, demo_salt = hash_password("demo1234")
        admin_hash, admin_salt = hash_password("admin1234")
        cur.execute(
            "INSERT INTO users (name, email, phone, address, password_hash, salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                "คุณพิมพ์ชนก แสนสุข",
                "demo@flourhouse.com",
                "089-456-7890",
                "55/12 ซอยทองหล่อ 13 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110",
                demo_hash,
                demo_salt,
                "member",
                now_iso(),
            ),
        )
        cur.execute(
            "INSERT INTO users (name, email, phone, address, password_hash, salt, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                "เจ้าของร้าน (Admin)",
                "admin@flourhouse.com",
                "089-123-4567",
                "128/9 ซอยสุขุมวิท 49 กรุงเทพฯ 10110",
                admin_hash,
                admin_salt,
                "admin",
                now_iso(),
            ),
        )

    # Seed products if empty
    if cur.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
        seed_products = [
            (
                "prod-croissant",
                "Croissant",
                "ครัวซองต์เนยสดฝรั่งเศส",
                "ขนมปัง & เพสตรี้",
                65,
                "assets/croissant.jpg",
                "ครัวซองต์โฮมเมดสูตรเนยสดฝรั่งเศสแท้ รีดแป้งหลายชั้นอย่างพิถีพิถัน จนได้ผิวด้านนอกกรอบสีทองอร่ามและเนื้อในนุ่มชุ่มเนยเป็นโพรงรังผึ้ง หอมกรุ่นทุกเช้า",
                "แป้งสาลีฝรั่งเศส, เนยสดแท้ 82%, นมสด, ยีสต์ธรรมชาติ",
                1,
                1,
                4.9,
                128,
                now_iso(),
            ),
            (
                "prod-butter-bread",
                "Butter Bread",
                "ขนมปังเนยสดโฮมเมด",
                "ขนมปัง & เพสตรี้",
                45,
                "assets/butter-bread.jpg",
                "ขนมปังเนยสดเนื้อนุ่มฟูละลายในปาก หอมกลิ่นเนยแท้และนมสดอ่อน ๆ อบสดใหม่ทุกวัน ทานเปล่า ๆ ก็อร่อย หรือทานคู่กับแยมและกาแฟยามเช้าก็ลงตัว",
                "แป้งขนมปังพรีเมียม, เนยจืดแท้, วิปปิ้งครีม, น้ำผึ้งดอกไม้ป่า",
                0,
                1,
                4.8,
                94,
                now_iso(),
            ),
            (
                "prod-cookie",
                "Cookie",
                "ซอฟต์คุกกี้ช็อกโกแลตชิพ",
                "คุกกี้ & บราวนี่",
                40,
                "assets/cookie.jpg",
                "คุกกี้โฮมเมดชิ้นหนา กรอบนอกนุ่มหนึบด้านใน อัดแน่นด้วยดาร์กช็อกโกแลตชิพเข้มข้นและวานิลลาแท้ หวานกำลังดี หอมเนยตั้งแต่เปิดกล่อง",
                "ดาร์กช็อกโกแลต 70%, เนยสด, น้ำตาลทรายแดงออร์แกนิก, ฝักวานิลลา",
                1,
                1,
                4.9,
                156,
                now_iso(),
            ),
            (
                "prod-cupcake",
                "Cupcake",
                "คัพเค้กครีมสดโบว์พาสเทล",
                "เค้ก & คัพเค้ก",
                50,
                "assets/cupcake.jpg",
                "คัพเค้กวานิลลาเนื้อนุ่มชุ่มฉ่ำ บีบครีมสดสตรอว์เบอร์รีสีชมพูพาสเทลละมุนลิ้น ตกแต่งอย่างน่ารัก เหมาะเป็นของขวัญทุกโอกาส",
                "สปันจ์วานิลลา, บัตเตอร์ครีมนมสด, ซอสสตรอว์เบอร์รีโฮมเมด",
                1,
                1,
                5.0,
                142,
                now_iso(),
            ),
            (
                "prod-brownie",
                "Brownie",
                "ดาร์กช็อกโกแลตฟัดจ์บราวนี่",
                "คุกกี้ & บราวนี่",
                55,
                "assets/brownie.jpg",
                "บราวนี่เนื้อฟัดจ์หนึบเข้มข้นจากดาร์กช็อกโกแลตเบลเยียมแท้ หน้ากรอบฟิล์มสวย หวานน้อย หอมโกโก้เน้น ๆ เต็มคำสำหรับคนรักช็อกโกแลต",
                "ช็อกโกแลตเบลเยียม 72%, ผงโกโก้ดัตช์, เนยแท้, ไข่ไก่ออร์แกนิก",
                0,
                1,
                4.9,
                112,
                now_iso(),
            ),
            (
                "prod-cake-slice",
                "Cake Slice",
                "เค้กสตรอว์เบอร์รีครีมสด",
                "เค้ก & คัพเค้ก",
                70,
                "assets/cake-slice.jpg",
                "เค้กสปันจ์วานิลลาเนื้อเบาฟูสลับชั้นวิปปิ้งครีมนมสดฮอกไกโดและสตรอว์เบอร์รีสดลูกโต รสชาติหวานหอมสดชื่น ละมุนใจทุกคำที่ตัก",
                "วิปปิ้งครีมนมสดแท้, สตรอว์เบอร์รีสด, สปันจ์เค้กวานิลลา",
                1,
                0,
                4.9,
                87,
                now_iso(),
            ),
        ]
        cur.executemany(
            """
            INSERT INTO products
            (id, name, thai_name, category, price, image, description, ingredients, featured, best_seller, rating, reviews, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            seed_products,
        )

    # Seed sample orders if empty
    if cur.execute("SELECT COUNT(*) FROM orders").fetchone()[0] == 0:
        demo_user = cur.execute("SELECT id FROM users WHERE email = ?", ("demo@flourhouse.com",)).fetchone()
        demo_uid = demo_user["id"] if demo_user else None

        cur.execute(
            """
            INSERT INTO orders (id, user_id, customer_name, phone, delivery_method, address, payment_method, note, subtotal, shipping, total, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "FHB-2026001",
                demo_uid,
                "คุณพิมพ์ชนก แสนสุข",
                "089-456-7890",
                "จัดส่งถึงบ้าน",
                "55/12 ซอยทองหล่อ 13 แขวงคลองตันเหนือ เขตวัฒนา กรุงเทพฯ 10110",
                "โอนเงิน / PromptPay",
                "เขียนการ์ดว่า Happy Morning ค่ะ",
                330,
                0,
                330,
                "สำเร็จแล้ว",
                now_iso(),
            ),
        )
        cur.executemany(
            """
            INSERT INTO order_items (order_id, product_id, name, thai_name, category, price, quantity, image)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("FHB-2026001", "prod-croissant", "Croissant", "ครัวซองต์เนยสดฝรั่งเศส", "ขนมปัง & เพสตรี้", 65, 2, "assets/croissant.jpg"),
                ("FHB-2026001", "prod-cupcake", "Cupcake", "คัพเค้กครีมสดโบว์พาสเทล", "เค้ก & คัพเค้ก", 50, 4, "assets/cupcake.jpg"),
            ],
        )

        cur.execute(
            """
            INSERT INTO orders (id, user_id, customer_name, phone, delivery_method, address, payment_method, note, subtotal, shipping, total, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "FHB-2026002",
                None,
                "คุณณัฐพล ใจดี",
                "081-222-3344",
                "รับที่ร้าน",
                "รับสินค้าหน้าร้าน Flour House Bakery (ซอยสุขุมวิท 49)",
                "เก็บเงินปลายทาง",
                "",
                250,
                0,
                250,
                "กำลังเตรียมสินค้า",
                now_iso(),
            ),
        )
        cur.executemany(
            """
            INSERT INTO order_items (order_id, product_id, name, thai_name, category, price, quantity, image)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("FHB-2026002", "prod-cake-slice", "Cake Slice", "เค้กสตรอว์เบอร์รีครีมสด", "เค้ก & คัพเค้ก", 70, 2, "assets/cake-slice.jpg"),
                ("FHB-2026002", "prod-brownie", "Brownie", "ดาร์กช็อกโกแลตฟัดจ์บราวนี่", "คุกกี้ & บราวนี่", 55, 2, "assets/brownie.jpg"),
            ],
        )

    # Seed messages if empty
    if cur.execute("SELECT COUNT(*) FROM messages").fetchone()[0] == 0:
        cur.execute(
            "INSERT INTO messages (id, name, phone, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (
                "MSG-101",
                "คุณอลิสา",
                "086-999-1122",
                "สั่งทำเค้กพิเศษ",
                "สอบถามสั่งทำเค้กวันเกิดขนาด 2 ปอนด์ ธีมชมพูพาสเทล + น้องหมี สำหรับวันเสาร์นี้ค่ะ",
                now_iso(),
            ),
        )

    conn.commit()
    conn.close()


def row_to_product(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "thaiName": row["thai_name"],
        "category": row["category"],
        "price": row["price"],
        "image": row["image"],
        "description": row["description"],
        "ingredients": row["ingredients"],
        "featured": bool(row["featured"]),
        "bestSeller": bool(row["best_seller"]),
        "rating": row["rating"],
        "reviews": row["reviews"],
    }


def row_to_user(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "address": row["address"],
        "role": row["role"],
        "createdAt": row["created_at"],
    }


def fetch_orders_with_items(conn, user_id=None):
    if user_id is not None:
        orders = conn.execute(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, rowid DESC", (user_id,)
        ).fetchall()
    else:
        orders = conn.execute("SELECT * FROM orders ORDER BY created_at DESC, rowid DESC").fetchall()

    result = []
    for o in orders:
        items = conn.execute("SELECT * FROM order_items WHERE order_id = ?", (o["id"],)).fetchall()
        result.append(
            {
                "id": o["id"],
                "userId": o["user_id"],
                "createdAt": o["created_at"],
                "customerName": o["customer_name"],
                "phone": o["phone"],
                "deliveryMethod": o["delivery_method"],
                "address": o["address"],
                "paymentMethod": o["payment_method"],
                "note": o["note"],
                "subtotal": o["subtotal"],
                "shipping": o["shipping"],
                "total": o["total"],
                "status": o["status"],
                "items": [
                    {
                        "productId": it["product_id"],
                        "name": it["name"],
                        "thaiName": it["thai_name"],
                        "category": it["category"],
                        "price": it["price"],
                        "quantity": it["quantity"],
                        "image": it["image"],
                    }
                    for it in items
                ],
            }
        )
    return result


class BakeryHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        # Prevent stale caching for API & assets during edits
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def send_json(self, status: int, payload: dict | list):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def get_auth_user(self, conn):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        if not token:
            return None
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON s.user_id = u.id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        return row

    def require_admin(self, conn):
        user = self.get_auth_user(conn)
        if not user:
            self.send_json(401, {"error": "กรุณาเข้าสู่ระบบผู้ดูแลร้าน"})
            return None
        if user["role"] != "admin":
            self.send_json(403, {"error": "ไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแลร้าน (Admin Only)"})
            return None
        return user

    # Block direct download of SQLite DB or server source files
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/data/") or path.endswith(".db") or path == "/server.py":
            self.send_json(403, {"error": "Forbidden"})
            return

        if not path.startswith("/api/"):
            if path == "/":
                self.path = "/index.html"
            return super().do_GET()

        conn = get_db()
        try:
            if path == "/api/health":
                self.send_json(200, {"ok": True, "database": "sqlite", "time": now_iso()})
                return

            if path == "/api/products":
                rows = conn.execute("SELECT * FROM products ORDER BY created_at DESC, rowid ASC").fetchall()
                self.send_json(200, {"products": [row_to_product(r) for r in rows]})
                return

            if path == "/api/auth/me":
                user = self.get_auth_user(conn)
                if not user:
                    self.send_json(401, {"error": "Unauthorized"})
                    return
                orders = fetch_orders_with_items(conn, user_id=user["id"])
                self.send_json(200, {"user": row_to_user(user), "orders": orders})
                return

            if path == "/api/orders":
                user = self.get_auth_user(conn)
                if not user:
                    self.send_json(401, {"error": "กรุณาเข้าสู่ระบบ"})
                    return
                if user["role"] == "admin":
                    orders = fetch_orders_with_items(conn)
                else:
                    orders = fetch_orders_with_items(conn, user_id=user["id"])
                self.send_json(200, {"orders": orders})
                return

            if path == "/api/admin/overview":
                admin = self.require_admin(conn)
                if not admin:
                    return
                products = [row_to_product(r) for r in conn.execute("SELECT * FROM products ORDER BY rowid ASC").fetchall()]
                orders = fetch_orders_with_items(conn)
                messages = [
                    {
                        "id": m["id"],
                        "name": m["name"],
                        "phone": m["phone"],
                        "topic": m["topic"],
                        "message": m["message"],
                        "createdAt": m["created_at"],
                    }
                    for m in conn.execute("SELECT * FROM messages ORDER BY created_at DESC, rowid DESC").fetchall()
                ]
                members = [
                    row_to_user(u)
                    for u in conn.execute("SELECT * FROM users ORDER BY created_at DESC").fetchall()
                ]
                self.send_json(
                    200,
                    {
                        "products": products,
                        "orders": orders,
                        "messages": messages,
                        "members": members,
                    },
                )
                return

            self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()

    def do_POST(self):
        path = urlparse(self.path).path
        conn = get_db()
        try:
            data = self.read_json_body()

            if path == "/api/auth/register":
                name = str(data.get("name", "")).strip()
                email = str(data.get("email", "")).strip().lower()
                phone = str(data.get("phone", "")).strip()
                password = str(data.get("password", ""))
                if not name or not email or len(password) < 4:
                    self.send_json(400, {"error": "กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 4 ตัวอักษร"})
                    return
                exists = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
                if exists:
                    self.send_json(409, {"error": "อีเมลนี้ถูกใช้งานแล้ว"})
                    return
                pw_hash, salt = hash_password(password)
                cur = conn.execute(
                    "INSERT INTO users (name, email, phone, address, password_hash, salt, role, created_at) VALUES (?, ?, ?, '', ?, ?, 'member', ?)",
                    (name, email, phone, pw_hash, salt, now_iso()),
                )
                user_id = cur.lastrowid
                token = secrets.token_urlsafe(32)
                conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user_id, now_iso()))
                conn.commit()
                user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                self.send_json(201, {"token": token, "user": row_to_user(user)})
                return

            if path == "/api/auth/login":
                identifier = str(data.get("email", "")).strip().lower()
                password = str(data.get("password", ""))
                user = conn.execute(
                    "SELECT * FROM users WHERE lower(email) = ? OR lower(name) = ?",
                    (identifier, identifier),
                ).fetchone()
                if not user or not verify_password(password, user["password_hash"], user["salt"]):
                    self.send_json(401, {"error": "อีเมลหรือรหัสผ่านไม่ถูกต้อง"})
                    return
                token = secrets.token_urlsafe(32)
                conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user["id"], now_iso()))
                conn.commit()
                self.send_json(200, {"token": token, "user": row_to_user(user)})
                return

            if path == "/api/auth/logout":
                auth = self.headers.get("Authorization", "")
                if auth.startswith("Bearer "):
                    token = auth[7:].strip()
                    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                    conn.commit()
                self.send_json(200, {"ok": True})
                return

            if path == "/api/orders":
                customer_name = str(data.get("customerName", "")).strip()
                phone = str(data.get("phone", "")).strip()
                delivery_method = str(data.get("deliveryMethod", "จัดส่งถึงบ้าน")).strip()
                address = str(data.get("address", "")).strip()
                payment_method = str(data.get("paymentMethod", "โอนเงิน / PromptPay")).strip()
                note = str(data.get("note", "")).strip()
                raw_items = data.get("items", [])

                if not customer_name or not phone or not address or not raw_items:
                    self.send_json(400, {"error": "กรุณากรอกข้อมูลการสั่งซื้อและเลือกสินค้าให้ครบถ้วน"})
                    return

                # Verify product prices directly from SQLite DB
                resolved_items = []
                subtotal = 0
                for item in raw_items:
                    pid = item.get("productId")
                    qty = max(1, int(item.get("quantity", 1)))
                    prod = conn.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
                    if not prod:
                        self.send_json(400, {"error": f"ไม่พบสินค้า {pid}"})
                        return
                    subtotal += prod["price"] * qty
                    resolved_items.append(
                        {
                            "product_id": prod["id"],
                            "name": prod["name"],
                            "thai_name": prod["thai_name"],
                            "category": prod["category"],
                            "price": prod["price"],
                            "quantity": qty,
                            "image": prod["image"],
                        }
                    )

                shipping = 0 if (delivery_method == "รับที่ร้าน" or subtotal >= 300) else 40
                total = subtotal + shipping

                count = conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
                order_id = f"FHB-{datetime.now(BKK_TZ).year}{count + 1:03d}"
                # Ensure uniqueness if rows deleted
                while conn.execute("SELECT 1 FROM orders WHERE id = ?", (order_id,)).fetchone():
                    order_id = f"FHB-{datetime.now(BKK_TZ).year}{int(time.time() % 100000):05d}"

                user = self.get_auth_user(conn)
                user_id = user["id"] if user else None

                conn.execute(
                    """
                    INSERT INTO orders (id, user_id, customer_name, phone, delivery_method, address, payment_method, note, subtotal, shipping, total, status, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'รอดำเนินการ', ?)
                    """,
                    (order_id, user_id, customer_name, phone, delivery_method, address, payment_method, note, subtotal, shipping, total, now_iso()),
                )
                for it in resolved_items:
                    conn.execute(
                        """
                        INSERT INTO order_items (order_id, product_id, name, thai_name, category, price, quantity, image)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (order_id, it["product_id"], it["name"], it["thai_name"], it["category"], it["price"], it["quantity"], it["image"]),
                    )
                conn.commit()
                created = fetch_orders_with_items(conn)
                order_obj = next((o for o in created if o["id"] == order_id), None)
                self.send_json(201, {"order": order_obj})
                return

            if path == "/api/messages":
                name = str(data.get("name", "")).strip()
                phone = str(data.get("phone", "")).strip()
                topic = str(data.get("topic", "สอบถามสินค้า")).strip()
                message = str(data.get("message", "")).strip()
                if not name or not phone or not message:
                    self.send_json(400, {"error": "กรุณากรอกข้อมูลติดต่อให้ครบถ้วน"})
                    return
                msg_id = f"MSG-{int(time.time() * 1000)}"
                conn.execute(
                    "INSERT INTO messages (id, name, phone, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (msg_id, name, phone, topic, message, now_iso()),
                )
                conn.commit()
                self.send_json(201, {"ok": True, "id": msg_id})
                return

            if path == "/api/products":
                admin = self.require_admin(conn)
                if not admin:
                    return
                pid = "prod-" + str(int(time.time() * 1000))
                conn.execute(
                    """
                    INSERT INTO products (id, name, thai_name, category, price, image, description, ingredients, featured, best_seller, rating, reviews, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 1, ?)
                    """,
                    (
                        pid,
                        str(data.get("name", "")).strip(),
                        str(data.get("thaiName", "")).strip(),
                        str(data.get("category", "ขนมปัง & เพสตรี้")).strip(),
                        int(data.get("price", 50)),
                        str(data.get("image", "assets/cupcake.jpg")).strip(),
                        str(data.get("description", "")).strip(),
                        str(data.get("ingredients", "เนยสดแท้ แป้งคุณภาพพรีเมียม อบสดใหม่ทุกวัน")).strip(),
                        1 if data.get("featured") else 0,
                        1 if data.get("bestSeller") else 0,
                        now_iso(),
                    ),
                )
                conn.commit()
                prod = conn.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
                self.send_json(201, {"product": row_to_product(prod)})
                return

            if path == "/api/upload":
                admin = self.require_admin(conn)
                if not admin:
                    return
                data_url = data.get("dataUrl", "")
                match = re.match(r"^data:image/(png|jpeg|jpg|webp|gif);base64,(.+)$", data_url, re.DOTALL)
                if not match:
                    self.send_json(400, {"error": "ไฟล์รูปภาพไม่ถูกต้อง"})
                    return
                ext = "jpg" if match.group(1) == "jpeg" else match.group(1)
                raw_bytes = base64.b64decode(match.group(2))
                filename = f"upload_{int(time.time() * 1000)}_{secrets.token_hex(3)}.{ext}"
                with open(os.path.join(UPLOAD_DIR, filename), "wb") as f:
                    f.write(raw_bytes)
                self.send_json(201, {"url": f"assets/uploads/{filename}"})
                return

            self.send_json(404, {"error": "Not found"})
        except Exception as exc:
            self.send_json(500, {"error": f"Server error: {exc}"})
        finally:
            conn.close()

    def do_PUT(self):
        path = urlparse(self.path).path
        conn = get_db()
        try:
            data = self.read_json_body()

            if path == "/api/auth/profile":
                user = self.get_auth_user(conn)
                if not user:
                    self.send_json(401, {"error": "Unauthorized"})
                    return
                name = str(data.get("name", user["name"])).strip()
                phone = str(data.get("phone", user["phone"])).strip()
                address = str(data.get("address", user["address"])).strip()
                conn.execute(
                    "UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?",
                    (name, phone, address, user["id"]),
                )
                conn.commit()
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                self.send_json(200, {"user": row_to_user(updated)})
                return

            if path.startswith("/api/products/"):
                admin = self.require_admin(conn)
                if not admin:
                    return
                pid = path.split("/api/products/", 1)[1]
                existing = conn.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
                if not existing:
                    self.send_json(404, {"error": "ไม่พบสินค้า"})
                    return
                conn.execute(
                    """
                    UPDATE products
                    SET name = ?, thai_name = ?, category = ?, price = ?, image = ?, description = ?, featured = ?, best_seller = ?
                    WHERE id = ?
                    """,
                    (
                        str(data.get("name", existing["name"])).strip(),
                        str(data.get("thaiName", existing["thai_name"])).strip(),
                        str(data.get("category", existing["category"])).strip(),
                        int(data.get("price", existing["price"])),
                        str(data.get("image", existing["image"])).strip(),
                        str(data.get("description", existing["description"])).strip(),
                        1 if data.get("featured") else 0,
                        1 if data.get("bestSeller") else 0,
                        pid,
                    ),
                )
                conn.commit()
                prod = conn.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
                self.send_json(200, {"product": row_to_product(prod)})
                return

            self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()

    def do_PATCH(self):
        path = urlparse(self.path).path
        conn = get_db()
        try:
            data = self.read_json_body()
            if path.startswith("/api/orders/") and path.endswith("/status"):
                admin = self.require_admin(conn)
                if not admin:
                    return
                order_id = path[len("/api/orders/") : -len("/status")]
                status = str(data.get("status", "")).strip()
                valid = {"รอดำเนินการ", "กำลังเตรียมสินค้า", "กำลังจัดส่ง", "สำเร็จแล้ว", "ยกเลิก"}
                if status not in valid:
                    self.send_json(400, {"error": "สถานะไม่ถูกต้อง"})
                    return
                conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
                conn.commit()
                self.send_json(200, {"ok": True, "id": order_id, "status": status})
                return
            self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()

    def do_DELETE(self):
        path = urlparse(self.path).path
        conn = get_db()
        try:
            if path.startswith("/api/products/"):
                admin = self.require_admin(conn)
                if not admin:
                    return
                pid = path.split("/api/products/", 1)[1]
                conn.execute("DELETE FROM products WHERE id = ?", (pid,))
                conn.commit()
                self.send_json(200, {"ok": True})
                return
            self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", "8765"))
    server = ThreadingHTTPServer(("0.0.0.0", port), BakeryHandler)
    print(f"Flour House Bakery running on http://0.0.0.0:{port} (SQLite: {DB_PATH})")
    server.serve_forever()
