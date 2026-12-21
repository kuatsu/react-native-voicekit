import { StyleSheet, View, Text, TouchableOpacity, TextInput, Platform } from 'react-native';
import { VoiceError, VoiceEvent, VoiceKit, VoiceMode, useVoice } from 'react-native-voicekit';
import Dropdown from './components/dropdown';
import { useCallback, useEffect, useState } from 'react';

export default function App() {
  const [locale, setLocale] = useState('en-US');
  const [isLocaleInstalled, setIsLocaleInstalled] = useState(Platform.OS !== 'android');
  const [supportedLocales, setSupportedLocales] = useState<string[]>([]);
  const [volume, setVolume] = useState(0);

  const { available, listening, transcript, startListening, stopListening, resetTranscript } = useVoice({
    locale,
    enablePartialResults: true,
    mode: VoiceMode.Continuous,
    silenceTimeoutMs: 1000,
    useOnDeviceRecognizer: true,
  });

  useEffect(() => {
    VoiceKit.getSupportedLocales().then((locales) => {
      setSupportedLocales(locales.sort());
      setLocale((currentLocale) => (locales.includes(currentLocale) ? currentLocale : locales[0] ?? 'en-US'));
    });
  }, [locale]);

  useEffect(() => {
    VoiceKit.isOnDeviceModelInstalled(locale).then((isInstalled) => {
      setIsLocaleInstalled(isInstalled);
    });
  }, [locale]);

  useEffect(() => {
    if (!listening) {
      setVolume(0);
      return;
    }
    VoiceKit.addListener(VoiceEvent.VolumeChange, setVolume);
    return () => {
      VoiceKit.removeListener(VoiceEvent.VolumeChange, setVolume);
    };
  }, [listening]);

  const onModelDownloadProgress = useCallback((progress: number) => {
    console.log('Model download progress:', progress);
    if (progress >= 100) {
      setIsLocaleInstalled(true);
      VoiceKit.removeListener(VoiceEvent.ModelDownloadProgress, onModelDownloadProgress);
    }
  }, []);

  return (
    <View style={styles.container}>
      <Text>Is available: {available ? 'Yes' : 'No'}</Text>
      <Text>Is listening: {listening ? 'Yes' : 'No'}</Text>
      <View style={styles.meter}>
        <View style={[styles.meterLevel, { width: `${Math.round(volume * 100)}%` }]} />
      </View>
      <Text style={{ marginBottom: 30 }}>Volume: {volume.toFixed(2)}</Text>
      <Dropdown
        label={`Locale${Platform.OS === 'android' ? ` (is installed: ${isLocaleInstalled ? 'yes' : 'no'})` : ''}`}
        data={supportedLocales.map((l) => ({ label: l, value: l }))}
        maxHeight={300}
        value={locale}
        onChange={(item) => setLocale(item.value)}
        containerStyle={styles.dropdown}
        style={styles.dropdown}
      />
      {Platform.OS === 'android' && (
        <TouchableOpacity
          onPress={() => {
            VoiceKit.downloadOnDeviceModel(locale)
              .then((result) => {
                if (result.progressAvailable) {
                  VoiceKit.addListener(VoiceEvent.ModelDownloadProgress, onModelDownloadProgress);
                } else {
                  console.log('Model download status:', result.status);
                }
              })
              .catch((error) => {
                console.error('Error downloading model', error, error instanceof VoiceError ? error.details : null);
              });
          }}
          disabled={isLocaleInstalled}
          style={[styles.button, isLocaleInstalled && styles.disabledButton]}>
          <Text style={styles.buttonText}>Download "{locale}" Model</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        onPress={async () => {
          await startListening().catch((error) => {
            console.error('Error starting listening', error, error instanceof VoiceError ? error.details : null);
          });
        }}
        disabled={!available || !isLocaleInstalled || listening}
        style={[styles.button, (!available || !isLocaleInstalled || listening) && styles.disabledButton]}>
        <Text style={styles.buttonText}>Start Listening</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => stopListening()}
        disabled={!listening}
        style={[styles.button, !listening && styles.disabledButton]}>
        <Text style={styles.buttonText}>Stop Listening</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => resetTranscript()} style={styles.button}>
        <Text style={styles.buttonText}>Reset Transcript</Text>
      </TouchableOpacity>
      <TextInput multiline value={transcript} editable={false} style={styles.resultTextarea} placeholder="Transcript" />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: 'lightblue',
    borderRadius: 5,
    padding: 10,
    width: '100%',
  },
  buttonText: {
    textAlign: 'center',
  },
  container: {
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    flex: 1,
    gap: 10,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  dropdown: {
    width: '100%',
  },
  meter: {
    backgroundColor: '#ddd',
    borderRadius: 5,
    height: 10,
    overflow: 'hidden',
    width: '100%',
  },
  meterLevel: {
    backgroundColor: 'lightblue',
    height: '100%',
  },
  resultTextarea: {
    borderColor: '#aaa',
    borderRadius: 10,
    borderWidth: 1,
    height: 100,
    padding: 10,
    width: '100%',
  },
});
