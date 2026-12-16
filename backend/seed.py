
from datetime import date

from app import app
from config import db
from models import User, Workout


with app.app_context():

    # Clear existing data (optional)
    Workout.query.delete()
    User.query.delete()

    # Create users
    user1 = User(
        username="hope",
        email="hope@example.com"
    )
    user1.password_hash = "password123"

    user2 = User(
        username="john",
        email="john@example.com"
    )
    user2.password_hash = "password123"

    db.session.add_all([user1, user2])
    db.session.commit()

    # Create workouts
    workouts = [
        Workout(
            date=date(2026, 12, 10),
            duration_minutes=45,
            notes="Morning running",
            user_id=user1.id
        ),
        Workout(
            date=date(2026, 12, 11),
            duration_minutes=60,
            notes="Weight training",
            user_id=user1.id
        ),
        Workout(
            date=date(2026, 12, 12),
            duration_minutes=30,
            notes="Cycling",
            user_id=user1.id
        ),
        Workout(
            date=date(2026, 12, 13),
            duration_minutes=50,
            notes="Swimming",
            user_id=user2.id
        ),
        Workout(
            date=date(2026, 12, 14),
            duration_minutes=40,
            notes="Yoga",
            user_id=user2.id
        )
    ]

    db.session.add_all(workouts)
    db.session.commit()

    print("Database seeded successfully!")
