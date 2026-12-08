const appConfig = require('./app.json').expo;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

const plugins = appConfig.plugins.map(plugin => {
  if (plugin !== '@react-native-google-signin/google-signin' || !googleIosClientId) {
    return plugin;
  }

  const clientIdPrefix = googleIosClientId.replace(/\.apps\.googleusercontent\.com$/, '');
  if (clientIdPrefix === googleIosClientId) {
    throw new Error('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must be a Google OAuth client ID.');
  }

  return [
    '@react-native-google-signin/google-signin',
    { iosUrlScheme: `com.googleusercontent.apps.${clientIdPrefix}` },
  ];
});

module.exports = { ...appConfig, plugins };
