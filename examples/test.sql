-- Create Users table
CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT, -- Use SERIAL in PostgreSQL or IDENTITY(1,1) in SQL Server
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Roles table
CREATE TABLE roles (
    role_id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255)
);

-- Create Junction table to map Users to Roles
CREATE TABLE user_roles (
    user_id INT NOT NULL,
    role_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE
);

-- Insert sample roles
INSERT INTO roles (role_name, description) VALUES
('Admin', 'Full system access'),
('Editor', 'Can create and edit content'),
('Viewer', 'Read-only access');

-- Insert sample users
INSERT INTO users (username, email, password_hash) VALUES
('alice_admin', 'alice@example.com', 'hashed_password_1'),
('bob_editor', 'bob@example.com', 'hashed_password_2');

-- Assign roles to users
INSERT INTO user_roles (user_id, role_id) VALUES
(1, 1), -- Alice is an Admin
(2, 2), -- Bob is an Editor
(2, 3); -- Bob is also a Viewer
