CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    role VARCHAR(20) CHECK (role IN ('student', 'driver', 'parent', 'admin')) NOT NULL,
    gender VARCHAR(10) CHECK (gender IN ('female', 'male')) NOT NULL,
    kyc_status VARCHAR(20) DEFAULT 'pending' CHECK (kyc_status IN ('pending', 'verified', 'rejected')),
    discipline_points INT DEFAULT 100,
    has_golden_badge BOOLEAN DEFAULT FALSE,
    referral_credits DECIMAL(10, 2) DEFAULT 0.00,
    guardian_phone VARCHAR(20),
    vehicle_model VARCHAR(80),
    plate_number VARCHAR(30),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ride_groups (
    id SERIAL PRIMARY KEY,
    group_code VARCHAR(30) UNIQUE NOT NULL,
    commune_id VARCHAR(20) NOT NULL,
    destination_code VARCHAR(50) NOT NULL,
    time_slot VARCHAR(20) CHECK (time_slot IN ('08:00-12:30', '12:30-17:00', '08:00-17:00')) NOT NULL,
    group_gender VARCHAR(10) CHECK (group_gender IN ('female', 'male')) NOT NULL,
    group_type VARCHAR(20) DEFAULT 'auto' CHECK (group_type IN ('auto', 'trusted_circle')),
    invite_code VARCHAR(15) UNIQUE,
    captain_student_id INT REFERENCES users(id),
    driver_id INT REFERENCES users(id),
    status VARCHAR(25) DEFAULT 'forming' CHECK (status IN ('forming', 'searching_driver', 'active')),
    monthly_price_per_student DECIMAL(10, 2),
    contract_month VARCHAR(7)
);

CREATE TABLE group_members (
    id SERIAL PRIMARY KEY,
    group_id INT REFERENCES ride_groups(id),
    student_id INT REFERENCES users(id),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'overdue')),
    renew_next_month BOOLEAN DEFAULT TRUE,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE daily_seat_swaps (
    id SERIAL PRIMARY KEY,
    group_id INT REFERENCES ride_groups(id),
    absent_student_id INT REFERENCES users(id),
    substitute_student_id INT REFERENCES users(id),
    trip_date DATE NOT NULL,
    period_type VARCHAR(15) CHECK (period_type IN ('go_only', 'return_only', 'full_day')),
    status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'swapped', 'closed'))
);

CREATE TABLE daily_trips (
    id SERIAL PRIMARY KEY,
    group_id INT REFERENCES ride_groups(id),
    trip_date DATE NOT NULL,
    boarding_pin VARCHAR(4) NOT NULL,
    tracking_token VARCHAR(64) UNIQUE NOT NULL,
    status VARCHAR(25) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'driver_on_way', 'in_transit', 'completed', 'breakdown_backup', 'sos_alert')),
    backup_driver_id INT REFERENCES users(id)
);
