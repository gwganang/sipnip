const axios = require('axios');

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    
    if (req.method !== 'GET') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
    }

    try {
        const { username, token, captcha } = req.query;

        console.log(`[SIPNIP Backend] Incoming request for username: ${username}`);
        
        if (!username || !token || !captcha) {
            console.error('[SIPNIP Backend] Error: Missing parameters');
            return res.status(400).json({ success: false, error: 'Missing parameters. Please provide username, token, and captcha.' });
        }

        // NIP validation (18 digits)
        const nipRegex = /^\d{18}$/;
        if (!nipRegex.test(username)) {
            console.error(`[SIPNIP Backend] Error: Invalid NIP format for username: ${username}`);
            return res.status(400).json({ success: false, error: 'Invalid NIP format. NIP must be 18 digits.' });
        }

        const apiUrl = `https://asndigital.bkn.go.id/api/forget-password?username=${username}&token=${encodeURIComponent(token)}&captcha=${captcha}`;
        
        const response = await axios.get(apiUrl, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0'
            },
            timeout: 10000 // 10 seconds timeout
        });

        console.log(`[SIPNIP Backend] Response received for username ${username}: Status ${response.status}`);
        
        // Check for specific BKN API success status within the data
        if (response.data && response.data.status === false) {
            // Assuming BKN API returns { status: false, message: "NIP not found" } for 404 equivalent
            console.warn(`[SIPNIP Backend] BKN API reported failure for username ${username}: ${response.data.message || 'Unknown error'}`);
            return res.status(404).json({
                success: false,
                error: response.data.message || 'NIP not found or BKN API reported an issue.'
            });
        }

        return res.status(200).json({
            success: true,
            data: response.data,
            status: response.status
        });

    } catch (error) {
        console.error(`[SIPNIP Backend] Error processing request for username ${req.query.username}:`, error.message);
        let statusCode = error.response?.status || 500;
        let errorMessage = error.message;

        if (axios.isCancel(error)) {
            statusCode = 408; // Request Timeout
            errorMessage = 'Request to BKN API timed out.';
        } else if (error.response) {
            // The request was made and the server responded with a status code
            // that falls out of the range of 2xx
            errorMessage = error.response.data?.message || error.response.data?.error || error.message;
        } else if (error.request) {
            // The request was made but no response was received
            errorMessage = 'No response received from BKN API.';
        } else {
            // Something happened in setting up the request that triggered an Error
            errorMessage = 'Error setting up request to BKN API.';
        }

        return res.status(statusCode).json({
            success: false,
            error: errorMessage
        });
    }
};
