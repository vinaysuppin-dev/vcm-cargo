# EasyCargo MySQL Database Setup (Office + Home)

Both your **Office PC** and **Home PC** can run the exact same local MySQL database using these Git-tracked SQL files.

## Option A — Run via MySQL Workbench (Easiest)
1. Open **MySQL Workbench** and connect to your local MySQL server.
2. Click **File → Open SQL Script...** and select `001_schema.sql`, then click the **⚡ Execute** button.
3. Click **File → Open SQL Script...** and select `002_seed.sql`, then click **⚡ Execute**.
4. Refresh Schemas on the left — you will see `easycargo_db` with all 14 tables (`organisations`, `app_settings`, `roles`, `permissions`, `role_permissions`, `users`, `agents`, `vehicles`, `consigners`, `lrs`, `challans`, `challan_lrs`, `freight_bills`, `freight_bill_items`).

## Option B — Run via PowerShell / Command Prompt
If using the MySQL CLI bundled with MySQL Workbench (`mysql.exe`):

```powershell
& "C:\Program Files\MySQL\MySQL Workbench 8.0 CE\mysql.exe" -u root -p -e "source 001_schema.sql; source 002_seed.sql;"
```

*(Run that command from inside `C:\Users\rakshithbk\Desktop\E-gov\egov backend\db`.)*

## Working Between Office & Home via Git
- Never commit `.env` (your local MySQL password). Copy `.env.example` to `.env` on each PC.
- Whenever you add a new table or column, save it as a new SQL file (`003_...sql`) and push to Git so you can run it on your other PC in 5 seconds.
