// src/components/ServerStatus.js
// Small box that shows which server (laptop) the app is connected to.
//   green  "Connected to 10.0.13.61"
//   amber  "Searching for the server…"
//   red    "Server not found" + a field to type the IP the server prints
// Tap "Change" to type another address, or "Search again" to run auto-discovery.
// Used on the Login screen and the Profile screen.

import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import {
  findServer,
  getServerStatus,
  setServerManually,
  subscribeServer,
} from '../api/server';
import { radius } from '../theme/colors';

export default function ServerStatus() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [server, setServer] = useState(getServerStatus); // { baseUrl, status }
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');

  // Follow status changes from src/api/server.js (and stop following on unmount)
  useEffect(() => subscribeServer(setServer), []);

  // First time this box appears: search if nothing was found yet
  useEffect(() => {
    if (getServerStatus().status === 'idle') findServer();
  }, []);

  const host = server.baseUrl.replace(/^https?:\/\//, '');
  const isSearching = server.status === 'searching';
  const notFound = server.status === 'notFound';
  const showInput = editing || notFound;

  const save = async () => {
    setMessage('');
    const ok = await setServerManually(text);
    if (ok) {
      setEditing(false);
      setText('');
    } else {
      setMessage('No server answered there. Check the IP and that "npm run dev" is running.');
    }
  };

  const dotColor = notFound ? colors.error : isSearching ? colors.accent : colors.success;

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        {isSearching ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
        )}
        <Text style={styles.text} numberOfLines={1}>
          {isSearching
            ? 'Searching for the server on this Wi-Fi…'
            : notFound
              ? 'Server not found on this Wi-Fi'
              : `Server: ${host}`}
        </Text>
        {!isSearching && (
          <TouchableOpacity onPress={() => findServer()} hitSlop={8} accessibilityLabel="Search again">
            <Ionicons name="refresh" size={17} color={colors.primaryText} />
          </TouchableOpacity>
        )}
        {!isSearching && !notFound && (
          <TouchableOpacity onPress={() => setEditing((e) => !e)} hitSlop={8}>
            <Text style={styles.link}>{editing ? 'Close' : 'Change'}</Text>
          </TouchableOpacity>
        )}
      </View>

      {showInput && !isSearching && (
        <>
          <Text style={styles.hint}>
            Type the IP shown by the server ("From your phone open: http://…"):
          </Text>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="e.g. 10.0.13.61"
              placeholderTextColor={colors.textMuted}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={save}
            />
            <TouchableOpacity style={styles.button} onPress={save} disabled={!text.trim()}>
              <Text style={styles.buttonText}>Connect</Text>
            </TouchableOpacity>
          </View>
          {message ? <Text style={styles.error}>{message}</Text> : null}
        </>
      )}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    box: {
      marginTop: 14,
      padding: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      gap: 8,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    text: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text },
    link: { fontSize: 13, fontWeight: '800', color: colors.primaryText },
    hint: { fontSize: 12, color: colors.textMuted },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: colors.text,
      backgroundColor: colors.background,
    },
    button: {
      backgroundColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: radius.md,
    },
    buttonText: { color: colors.onPrimary, fontWeight: '800' },
    error: { fontSize: 12, color: colors.error },
  });
