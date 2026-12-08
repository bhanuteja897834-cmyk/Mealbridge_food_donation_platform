from app.db.database import Base, engine

# Import models so SQLAlchemy registers their tables
import app.models


def create_tables():
    Base.metadata.create_all(bind=engine)
    print("MealBridge database tables created successfully!")


if __name__ == "__main__":
    create_tables()