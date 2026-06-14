CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    level INT NOT NULL DEFAULT 1,
    exp INT NOT NULL DEFAULT 0,
    coins INT NOT NULL DEFAULT 1000,
    points INT NOT NULL DEFAULT 0,
    guild_id UUID,
    guild_role VARCHAR(20),
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

CREATE TABLE IF NOT EXISTS cities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    style VARCHAR(20) NOT NULL,
    grid_size INT NOT NULL DEFAULT 20,
    metrics JSONB NOT NULL DEFAULT '{"prosperity":0,"magicEfficiency":0,"satisfaction":0,"totalScore":0}'::jsonb,
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
    updated_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

CREATE INDEX IF NOT EXISTS idx_cities_user_id ON cities(user_id);

CREATE TABLE IF NOT EXISTS buildings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL,
    style VARCHAR(20) NOT NULL,
    pos_x INT NOT NULL,
    pos_y INT NOT NULL,
    level INT NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_buildings_city_id ON buildings(city_id);

CREATE TABLE IF NOT EXISTS city_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    severity INT NOT NULL,
    message TEXT NOT NULL,
    timestamp BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS competitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'waiting',
    start_time BIGINT NOT NULL,
    end_time BIGINT NOT NULL,
    participants UUID[] NOT NULL DEFAULT '{}',
    judges UUID[] NOT NULL DEFAULT '{}',
    city_blueprints JSONB NOT NULL DEFAULT '[]'::jsonb,
    winner_id UUID
);

CREATE INDEX IF NOT EXISTS idx_competitions_status ON competitions(status);

CREATE TABLE IF NOT EXISTS skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    cooldown INT NOT NULL,
    last_used BIGINT NOT NULL DEFAULT 0,
    UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS trade_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    buyer_id UUID REFERENCES users(id),
    item_type VARCHAR(20) NOT NULL,
    item_data JSONB NOT NULL,
    price INT NOT NULL,
    suggested_price_min INT NOT NULL,
    suggested_price_max INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'listed',
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
    sold_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_trade_status ON trade_listings(status);
CREATE INDEX IF NOT EXISTS idx_trade_seller ON trade_listings(seller_id);

CREATE TABLE IF NOT EXISTS trade_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_type VARCHAR(20) NOT NULL,
    price INT NOT NULL,
    timestamp BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

CREATE TABLE IF NOT EXISTS guilds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    leader_id UUID NOT NULL REFERENCES users(id),
    planning_center_level INT NOT NULL DEFAULT 1,
    material_bank_level INT NOT NULL DEFAULT 1,
    total_gold INT NOT NULL DEFAULT 0,
    total_materials INT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

CREATE TABLE IF NOT EXISTS guild_members (
    guild_id UUID NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member',
    contribution INT NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS guild_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guild_id UUID NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    message TEXT NOT NULL DEFAULT '',
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
    UNIQUE(guild_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_guild_apps_status ON guild_applications(status);

CREATE TABLE IF NOT EXISTS guild_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guild_id UUID NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(50),
    activity_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000
);

CREATE INDEX IF NOT EXISTS idx_guild_act_guild ON guild_activities(guild_id);
CREATE INDEX IF NOT EXISTS idx_guild_act_time ON guild_activities(created_at DESC);

CREATE TABLE IF NOT EXISTS leaderboard_cache (
    id SERIAL PRIMARY KEY,
    cache_type VARCHAR(50) NOT NULL,
    data JSONB NOT NULL,
    updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS city_favorites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT EXTRACT(EPOCH FROM NOW()) * 1000,
    UNIQUE(user_id, city_id)
);

CREATE INDEX IF NOT EXISTS idx_fav_city ON city_favorites(city_id);
CREATE INDEX IF NOT EXISTS idx_fav_user ON city_favorites(user_id);
