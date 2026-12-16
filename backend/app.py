from datetime import date

from flask import Flask, jsonify, request, session
from flask_migrate import Migrate
from flask_restful import Api, Resource
from flask_cors import CORS

from models import User, Workout
from schemas import UserSchema, WorkoutSchema
from config import db, bcrypt


app = Flask(__name__)

app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///auth.db"
app.config["SECRET_KEY"] = "some-super-secret-key"

db.init_app(app)
bcrypt.init_app(app)

migrate = Migrate(app, db)

api = Api(app)

# Allow React to communicate with Flask and use session cookies
CORS(
    app,
    origins=["http://localhost:5173"],
    supports_credentials=True
)


# Check whether the user is logged in
@app.before_request
def check_if_logged_in():

    # Allow browser preflight requests
    if request.method == "OPTIONS":
        return

    # Allow login, signup and home without a session
    if request.endpoint in ["login", "signup", "home"]:
        return

    # Require login for other endpoints
    if not session.get("user_id"):
        return {"error": "Unauthorized"}, 401


# -------------------------
# HOME
# -------------------------

class Home(Resource):
    def get(self):
        return {"message": "Welcome to my API"}, 200


# -------------------------
# SIGNUP
# -------------------------

class Signup(Resource):
    def post(self):
        data = request.get_json(silent=True) or {}

        username = data.get("username")
        email = data.get("email")
        password = data.get("password")

        if not username or not email or not password:
            return {
                "error": "Username, email and password are required."
            }, 400

        existing_user = User.query.filter(
            (User.username == username) |
            (User.email == email)
        ).first()

        if existing_user:
            return {
                "error": "Username or email already exists."
            }, 409

        user = User(
            username=username,
            email=email
        )

        user.password_hash = password

        db.session.add(user)
        db.session.commit()

        session["user_id"] = user.id

        return {
            "message": "Registration successful.",
            "user": UserSchema().dump(user)
        }, 201


# -------------------------
# LOGIN
# -------------------------

class Login(Resource):
    def post(self):
        data = request.get_json()

        username = data.get("username")
        password = data.get("password")

        if not username or not password:
            return {
                "error": "Username and password are required."
            }, 400

        user = User.query.filter_by(username=username).first()

        if user and user.authenticate(password):
            session.clear()
            session["user_id"] = user.id

            return {
                "message": "Login successful.",
                "user": UserSchema().dump(user)
            }, 200

        return {
            "error": "Invalid username or password."
        }, 401


# -------------------------
# LOGOUT
# -------------------------

class Logout(Resource):
    def delete(self):
        session.clear()

        return {
            "message": "Successfully logged out."
        }, 200


# -------------------------
# CHECK SESSION
# -------------------------

class Me(Resource):
    def get(self):
        user_id = session.get("user_id")

        user = db.session.get(User, user_id)

        if user is None:
            return {"error": "User not found."}, 404

        return {
            "user": UserSchema().dump(user)
        }, 200


# -------------------------
# USERS
# -------------------------

class Users(Resource):
    def get(self):
        users = User.query.all()

        return UserSchema(many=True).dump(users), 200


class UserByID(Resource):
    def get(self, id):
        user = db.session.get(User, id)

        if user is None:
            return {"error": "User not found."}, 404

        return UserSchema().dump(user), 200


# -------------------------
# WORKOUTS
# -------------------------

class Workouts(Resource):

    # GET all workouts belonging to the logged-in user
    def get(self):
        user_id = session["user_id"]

        page = request.args.get("page", 1, type=int)
        per_page = request.args.get("per_page", 5, type=int)

        workouts = Workout.query.filter_by(
            user_id=user_id
        ).order_by(
            Workout.date.desc()
        ).paginate(
            page=page,
            per_page=per_page,
            error_out=False
        )

        return {
            "workouts": [
                workout.to_dict()
                for workout in workouts.items
            ],
            "current_page": workouts.page,
            "pages": workouts.pages
        }, 200

    # CREATE a workout
    def post(self):
        data = request.get_json(silent=True) or {}

        workout_date = data.get("date")
        duration = data.get("duration_minutes")
        notes = data.get("notes", "")

        if not workout_date or duration is None:
            return {
                "error": "Date and duration are required."
            }, 400

        try:
            workout_date = date.fromisoformat(workout_date)
            duration = int(duration)

            if duration < 1 or duration > 1440:
                return {
                    "error": "Duration must be between 1 and 1440 minutes."
                }, 400

        except (ValueError, TypeError):
            return {
                "error": "Invalid date or duration."
            }, 400

        workout = Workout(
            date=workout_date,
            duration_minutes=duration,
            notes=notes,
            user_id=session["user_id"]
        )

        db.session.add(workout)
        db.session.commit()

        return workout.to_dict(), 201


# -------------------------
# SINGLE WORKOUT
# -------------------------

class WorkoutByID(Resource):

    # UPDATE a workout
    def patch(self, id):
        workout = Workout.query.filter_by(
            id=id,
            user_id=session["user_id"]
        ).first()

        if workout is None:
            return {"error": "Workout not found."}, 404

        data = request.get_json(silent=True) or {}

        if "date" in data:
            try:
                workout.date = date.fromisoformat(data["date"])
            except (ValueError, TypeError):
                return {"error": "Invalid date."}, 400

        if "duration_minutes" in data:
            try:
                duration = int(data["duration_minutes"])

                if duration < 1 or duration > 1440:
                    return {"error": "Invalid duration."}, 400

                workout.duration_minutes = duration

            except (ValueError, TypeError):
                return {"error": "Invalid duration."}, 400

        if "notes" in data:
            workout.notes = data["notes"]

        db.session.commit()

        return workout.to_dict(), 200

    # DELETE a workout
    def delete(self, id):
        workout = Workout.query.filter_by(
            id=id,
            user_id=session["user_id"]
        ).first()

        if workout is None:
            return {"error": "Workout not found."}, 404

        db.session.delete(workout)
        db.session.commit()

        return {"message": "Workout deleted successfully."}, 200


# -------------------------
# REGISTER API ROUTES
# -------------------------

api.add_resource(Home, "/", "/home", endpoint="home")
api.add_resource(Signup, "/signup", endpoint="signup")
api.add_resource(Login, "/login", endpoint="login")
api.add_resource(Logout, "/logout", endpoint="logout")
api.add_resource(Me, "/me")

api.add_resource(Users, "/users")
api.add_resource(UserByID, "/users/<int:id>")

api.add_resource(Workouts, "/resource")
api.add_resource(WorkoutByID, "/resource/<int:id>")


if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5555)

