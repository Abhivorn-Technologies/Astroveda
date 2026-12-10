import asyncio
from getpass import getpass

from app.db.session import AsyncSessionLocal
from app.modules.admin.service import create_admin_user


async def main() -> None:
    email = input("Admin email: ").strip()
    full_name = input("Full name: ").strip()
    password = getpass("Password: ")

    async with AsyncSessionLocal() as db:
        admin = await create_admin_user(
            db=db,
            email=email,
            full_name=full_name,
            password=password,
            role="super_admin",
        )
        print(f"Created super_admin: {admin.email} (id={admin.id})")


if __name__ == "__main__":
    asyncio.run(main())
