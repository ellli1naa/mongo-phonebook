const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const session = require('express-session');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(session({
    secret: 'phonebook_key_2026',
    resave: false,
    saveUninitialized: false
}));

const url = 'mongodb://127.0.0.1:27017';
let db;

MongoClient.connect(url).then(client => {
    db = client.db('phonebook_lab');
    console.log('MongoDB підключено');
});

app.post('/api/register', async (req, res) => {
    const { user, pass } = req.body;
    if (!user || !pass) return res.json({ success: false, msg: 'Поля не можуть бути пустими' });
    const exists = await db.collection('users').findOne({ user });
    if (exists) return res.json({ success: false, msg: 'Користувач вже є' });
    await db.collection('users').insertOne({ user, pass });
    res.json({ success: true });
});

app.post('/api/login', async (req, res) => {
    const { user, pass } = req.body;
    const found = await db.collection('users').findOne({ user, pass });
    if (found) {
        req.session.userId = found._id.toString();
        res.json({ success: true });
    } else res.json({ success: false, msg: 'Помилка входу' });
});

const checkAuth = (req, res, next) => {
    if (!req.session.userId) return res.status(401).send();
    next();
};

app.get('/api/contacts', checkAuth, async (req, res) => {
    const { val } = req.query;
    let query = { ownerId: req.session.userId };
    
    if (val) {
        query['$or'] = [
            { 'ПІБ': { $regex: val, $options: 'i' } },
            { 'Телефон': { $regex: val, $options: 'i' } },
            { 'Пошта': { $regex: val, $options: 'i' } },
            { 'Місце роботи': { $regex: val, $options: 'i' } },
            { 'Пояснення': { $regex: val, $options: 'i' } }
        ];
    }
    const list = await db.collection('contacts').find(query).toArray();
    res.json(list);
});

app.post('/api/contacts', checkAuth, async (req, res) => {
    const data = req.body;
    data.ownerId = req.session.userId;
    await db.collection('contacts').insertOne(data);
    res.json({ success: true });
});

app.put('/api/contacts/:id', checkAuth, async (req, res) => {
    const data = req.body;
    
    await db.collection('contacts').updateOne(
        { _id: new ObjectId(req.params.id), ownerId: req.session.userId },
        { $set: data } 
    );
    res.json({ success: true });
});

app.delete('/api/contacts/:id', checkAuth, async (req, res) => {
    await db.collection('contacts').deleteOne({ 
        _id: new ObjectId(req.params.id), 
        ownerId: req.session.userId 
    });
    res.json({ success: true });
});

app.listen(3000, () => console.log('Сервер: http://localhost:3000'));