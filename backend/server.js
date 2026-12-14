const http = require('http');
const fs = require('fs');
const path = require('path');
const StudriveMatchingEngine = require('./engines/matchingEngine');
const { calculateStudrivePricing } = require('./engines/pricingCalculator');
const { generateBoardingPin, triggerSOSAlert } = require('./engines/safetyDiscipline');

const communesData = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/algiers-communes.json'), 'utf8'));
const universitiesData = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/universities.json'), 'utf8'));
const engine = new StudriveMatchingEngine([]);

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method === 'GET' && req.url === '/api/config') {
    res.writeHead(200);
    return res.end(JSON.stringify({ app: 'Studrive', communesData, universitiesData }));
  }

  if (req.method === 'POST' && req.url === '/api/match') {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      const payload = JSON.parse(body || '{}');
      const group = engine.findOrCreateGroup(payload);
      const commune = communesData.communes.find(c => c.id === payload.communeId);
      const distanceKm = commune ? commune.distance_km[payload.destinationCode] || 12 : 12;
      const pricing = calculateStudrivePricing({ distanceKm, timeSlot: payload.timeSlot });

      res.writeHead(200);
      res.end(JSON.stringify({
        group,
        smartHub: commune ? commune.smart_hub : '',
        suggestedDeparture: commune ? commune.suggested_departure[payload.timeSlot] : '',
        pricing,
        dailyBoardingPin: generateBoardingPin()
      }));
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/api/sos') {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      const payload = JSON.parse(body || '{}');
      res.writeHead(200);
      res.end(JSON.stringify(triggerSOSAlert(payload)));
    });
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Studrive API running on port ${PORT}`));
