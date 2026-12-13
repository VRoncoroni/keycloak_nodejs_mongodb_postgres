// Executed by the mongo image on the first start only (empty data volume).
// Creates a least-privilege user for the API, restricted to its own database.
const dbName = process.env.MONGO_APP_DATABASE;
const username = process.env.MONGO_APP_USERNAME;
const password = process.env.MONGO_APP_PASSWORD;

db.getSiblingDB(dbName).createUser({
  user: username,
  pwd: password,
  roles: [{ role: 'readWrite', db: dbName }],
});
print(`Created MongoDB user "${username}" on database "${dbName}"`);
