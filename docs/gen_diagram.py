# Generates database-diagram.png (and .svg) with Graphviz from the table definitions below.
import subprocess

T = {
 "users": [("id","BIGINT","PK"),("name","VARCHAR(80)",""),("email","VARCHAR(255)","UQ"),("password_hash","VARCHAR(255)",""),("role","ENUM user|admin",""),("is_active","BOOL",""),("created_at / updated_at","DATETIME","")],
 "sessions": [("id","CHAR(64) sha256","PK"),("user_id","BIGINT","FK"),("expires_at","DATETIME",""),("ip / user_agent","VARCHAR",""),("created_at","DATETIME","")],
 "password_reset_tokens": [("id","BIGINT","PK"),("user_id","BIGINT","FK"),("token_hash","CHAR(64)","UQ"),("expires_at","DATETIME",""),("used_at","DATETIME",""),("created_at","DATETIME","")],
 "addresses": [("id","BIGINT","PK"),("user_id","BIGINT","FK"),("full_name","VARCHAR(120)",""),("phone","VARCHAR(30)",""),("address_line","VARCHAR(255)",""),("city","VARCHAR(100)",""),("is_default","BOOL",""),("created_at / updated_at","DATETIME","")],
 "categories": [("id","BIGINT","PK"),("sort_order","INT",""),("is_active","BOOL",""),("created_at / updated_at","DATETIME","")],
 "category_translations": [("id","BIGINT","PK"),("category_id","BIGINT","FK"),("locale","en|sq|it","UQ*"),("name","VARCHAR(120)",""),("slug","VARCHAR(160)","UQ*")],
 "brands": [("id","BIGINT","PK"),("name","VARCHAR(120)","UQ"),("slug","VARCHAR(160)","UQ"),("created_at / updated_at","DATETIME","")],
 "products": [("id","BIGINT","PK"),("category_id","BIGINT","FK"),("brand_id","BIGINT","FK"),("price_cents","INT UNSIGNED",""),("image_url","VARCHAR(500)",""),("image_public_id","VARCHAR(255)",""),("is_weekly_deal","BOOL",""),("is_active","BOOL",""),("created_at / updated_at","DATETIME","")],
 "product_translations": [("id","BIGINT","PK"),("product_id","BIGINT","FK"),("locale","en|sq|it","UQ*"),("title","VARCHAR(200)",""),("slug","VARCHAR(220)",""),("info","TEXT","")],
 "inventory": [("id","BIGINT","PK"),("product_id","BIGINT","FK UQ"),("quantity","INT  CHECK >= 0",""),("low_stock_threshold","INT",""),("updated_at","DATETIME","")],
 "inventory_movements": [("id","BIGINT","PK"),("product_id","BIGINT","FK"),("order_id","BIGINT","FK null"),("user_id","BIGINT","FK null"),("type","ENUM initial|restock|adjustment|sale|cancel_restore",""),("quantity_change","INT",""),("quantity_after","INT",""),("note","VARCHAR(255)",""),("created_at","DATETIME","")],
 "orders": [("id","BIGINT","PK"),("order_number","VARCHAR(30)","UQ"),("user_id","BIGINT","FK"),("status","ENUM pending|confirmed|out_for_delivery|delivered|cancelled",""),("subtotal_cents / total_cents","INT",""),("ship_full_name / ship_phone","VARCHAR",""),("ship_address / ship_city","VARCHAR",""),("notes","VARCHAR(500)",""),("locale","en|sq|it",""),("cancelled_at","DATETIME",""),("created_at / updated_at","DATETIME","")],
 "order_items": [("id","BIGINT","PK"),("order_id","BIGINT","FK"),("product_id","BIGINT","FK"),("product_title","VARCHAR(200) snapshot",""),("unit_price_cents","INT snapshot",""),("quantity","INT",""),("line_total_cents","INT","")],
 "payments": [("id","BIGINT","PK"),("order_id","BIGINT","FK UQ"),("method","ENUM cod",""),("status","ENUM pending|collected|void",""),("amount_cents","INT",""),("collected_at","DATETIME",""),("created_at","DATETIME","")],
 "reviews": [("id","BIGINT","PK"),("user_id","BIGINT","FK UQ"),("rating","TINYINT 1-5",""),("comment","VARCHAR(1000)",""),("created_at / updated_at","DATETIME","")],
 "contact_messages": [("id","BIGINT","PK"),("name","VARCHAR(80)",""),("email","VARCHAR(255)",""),("message","VARCHAR(1500)",""),("ip","VARCHAR(45)",""),("created_at","DATETIME","")],
 "rate_limits": [("bucket_key","VARCHAR(190)","PK"),("hits","INT",""),("reset_at","DATETIME","")],
}

def esc(s): return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")

def node(name, cols):
    rows = "".join(
        f'<TR><TD ALIGN="LEFT" PORT="{c[0].split()[0].replace("/","")}">{esc(c[0])}</TD><TD ALIGN="LEFT"><FONT COLOR="#555555">{esc(c[1])}</FONT></TD>'
        f'<TD ALIGN="CENTER">{("<B>"+esc(c[2])+"</B>") if c[2] else "&nbsp;"}</TD></TR>' for c in cols)
    return (f'  {name} [label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" BGCOLOR="white">'
            f'<TR><TD COLSPAN="3" BGCOLOR="black"><FONT COLOR="white"><B>{name}</B></FONT></TD></TR>{rows}</TABLE>>];')

edges = [
 ("users","sessions","1:N"),("users","password_reset_tokens","1:N"),("users","addresses","1:N"),
 ("users","orders","1:N"),("users","reviews","1:0..1"),("users","inventory_movements","1:N"),
 ("categories","category_translations","1:N"),("categories","products","1:N"),("brands","products","1:N"),
 ("products","product_translations","1:N"),("products","inventory","1:1"),("products","inventory_movements","1:N"),
 ("products","order_items","1:N"),("orders","order_items","1:N"),("orders","payments","1:1"),("orders","inventory_movements","1:N"),
]

dot = ['digraph G {','  rankdir=LR; splines=polyline; nodesep=0.45; ranksep=1.1; bgcolor="white";',
       '  node [shape=plain, fontname="Helvetica", fontsize=11];',
       '  edge [fontname="Helvetica", fontsize=9, arrowtail=tee, arrowhead=crow, dir=both, color="#222222"];',
       '  labelloc="t"; fontsize=20; fontname="Helvetica-Bold"; label="E-commerce database  (MySQL 8 / InnoDB, utf8mb4)\\nPK = primary key   FK = foreign key   UQ = unique   UQ* = unique together   crow\'s foot = many";']
for n,c in T.items(): dot.append(node(n,c))
for a,b,l in edges: dot.append(f'  {a} -> {b} [xlabel="{l}"];')
dot.append("}")
open("database-diagram.dot","w").write("\n".join(dot))
subprocess.run(["dot","-Tpng","-Gdpi=130","database-diagram.dot","-o","database-diagram.png"],check=True)
subprocess.run(["dot","-Tsvg","database-diagram.dot","-o","database-diagram.svg"],check=True)
print("ok")
