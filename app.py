from flask import Flask, make_response, jsonify, request, session
from flask_migrate import Migrate
from flask_restful import Api, Resource

from models import User
from schemas import UserSchema
from config import db, bcrypt

app = Flask(__name__)

app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///auth.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = "some-super-secret-key"

db.init_app(app)
bcrypt.init_app(app)

migrate = Migrate(app, db)

api = Api(app)

@app.before_request
def check_if_logged_in():

    # Allow login and home without existing session
    if request.endpoint == "login" or request.endpoint == "home":
        return

    # Allow new user registration
    if request.endpoint == "signup":
        return

    # Require authentication for all other endpoints
    if not session.get("user_id"):
        return jsonify({"error": "Unauthorized"}), 401

# Resources

class Home(Resource):
    def get(self):
        return {"message": "Welcome to my API"}

class Signup(Resource):
    def post(self):
        data = request.get_json(silent=True) or {}

        username = data.get("username")
        email = data.get("email")
        password = data.get("password")

        if not username or not email or not password:
            return {"error": "Username, email and password are required."}, 400

        existing_user = User.query.filter(
            (User.username == username) |
            (User.email == email)
        ).first()

        if existing_user:
            return {"error": "Username or email already exists."}, 409

        user = User(username=username, email=email)
        user.password_hash = password

        db.session.add(user)
        db.session.commit()

        return UserSchema().dump(user), 201

class Users(Resource):
    def get(self):
        users = User.query.all()

        if not users:
            return jsonify({"message": "Users table is empty"})
        
        return UserSchema(many=True).dump(users), 200

    def post(self):
        data = request.get_json()

        new_user = User(
            username=data["username"],
            email=data["email"]
        )

        db.session.add(new_user)
        db.session.commit()

        return UserSchema().dump(new_user), 201

class UserByID(Resource):
    def get(self, id):
        user = User.query.get(id)

        if user is None:
            return {"error": "User not found"}, 404

        return UserSchema().dump(user), 200

class Login(Resource):
    def post(self):
        data = request.get_json(silent=True) or {}

        username = data.get("username")
        password = data.get("password")

        if not username or not password:
            return {"error": "Username and password are required."}, 400

        user = User.query.filter_by(username=username).first()

        if user and user.authenticate(password):
            session.clear()
            session["user_id"] = user.id

            return {
                "message": "Login successful.",
                "user": UserSchema().dump(user)
            }, 200

        return {"error": "Invalid username or password"}, 401

class Logout(Resource):
    def delete(self):
        session.clear()

        return {"message": "Successfully logged out"}, 200

class Me(Resource):
    def get(self):
        user_id = session.get("user_id")
        user = User.query.filter_by(id=user_id).first()

        if user is None:
            return {"error": "User not found"}, 404

        return UserSchema().dump(user), 200



api.add_resource(Home, "/", "/home", endpoint="home")
api.add_resource(Users, "/users", endpoint="users")
api.add_resource(UserByID, "/users/<int:id>")
api.add_resource(Login, "/login", endpoint="login")
api.add_resource(Logout, "/logout", endpoint="logout")
api.add_resource(Me, "/me")
api.add_resource(Signup, "/signup", endpoint="signup")

if __name__ == "__main__":
    app.run(debug=True, port=5555)
