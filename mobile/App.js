import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

// The phone app shows the live site. To try another server, set EXPO_PUBLIC_SWIPE_URL before `npx expo start`.
const HOME = process.env.EXPO_PUBLIC_SWIPE_URL || 'https://swipe.13-53-228-92.sslip.io/';
const origin = url => (/^https?:\/\/[^/?#]+/i.exec(url) || [''])[0].toLowerCase();

// Pull down to reload. iOS has it built into the web view; Android needs a scroll view around it.
function Page({ atTop, refreshing, onRefresh, children }) {
  if (Platform.OS !== 'android') return children;
  return (
    <ScrollView contentContainerStyle={styles.fill} refreshControl={<RefreshControl enabled={atTop} refreshing={refreshing} onRefresh={onRefresh} />}>
      {children}
    </ScrollView>
  );
}

export default function App() {
  const web = useRef(null);
  const canGoBack = useRef(false);
  const [failed, setFailed] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Android's back button goes back inside swipe first, and leaves the app only from its first page.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current || !web.current) return false;
      web.current.goBack();
      return true;
    });
    return () => sub.remove();
  }, []);

  // Pages of other sites open in a browser sheet, so swipe stays where it was.
  const onRequest = useCallback(req => {
    if (req.isTopFrame === false || !/^https?:/i.test(req.url) || origin(req.url) === origin(HOME)) return true;
    WebBrowser.openBrowserAsync(req.url).catch(() => {});
    return false;
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.fill} edges={Platform.OS === 'ios' ? ['top'] : ['top', 'bottom']}>
        {failed ? (
          <View style={styles.center}>
            <Text style={styles.title}>Can’t reach swipe</Text>
            <Text style={styles.body}>Check your internet connection and try again.</Text>
            <Pressable accessibilityRole="button" style={styles.button} onPress={() => setFailed(false)}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <Page atTop={atTop} refreshing={refreshing} onRefresh={() => { setRefreshing(true); web.current?.reload(); }}>
            <WebView
              ref={web}
              source={{ uri: HOME }}
              style={styles.fill}
              onShouldStartLoadWithRequest={onRequest}
              onNavigationStateChange={s => { canGoBack.current = s.canGoBack; }}
              onError={() => { canGoBack.current = false; setFailed(true); }}
              onContentProcessDidTerminate={() => web.current?.reload()}
              setSupportMultipleWindows={false}
              allowsBackForwardNavigationGestures
              pullToRefreshEnabled
              onScroll={e => setAtTop(e.nativeEvent.contentOffset.y <= 0)}
              onLoadEnd={() => setRefreshing(false)}
              startInLoadingState
              renderLoading={() => <View style={[StyleSheet.absoluteFill, styles.center]}><ActivityIndicator color="#111" /></View>}
            />
          </Page>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '600', color: '#111' },
  body: { fontSize: 16, color: '#555', marginTop: 8, textAlign: 'center' },
  button: { marginTop: 20, minHeight: 48, paddingHorizontal: 24, borderRadius: 12, backgroundColor: '#111', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
