import React, { useState } from "react";
import { View, Text, Button, Image, ActivityIndicator, Alert, StyleSheet } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router"; // Import router for navigation

export default function CameraScreen() {
  const [image, setImage] = useState(null);
  const [breed, setBreed] = useState(null);
  const [loading, setLoading] = useState(false);

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Denied", "Camera access is required to take photos.");
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
      identifyBreed(result.assets[0].uri);
    }
  };

  const identifyBreed = async (uri) => {
    setLoading(true);
    setBreed(null);

    // This is where you would call your local AI model
    setTimeout(() => {
      setBreed("This looks like a Holstein Cow 🐄");
      setLoading(false);
    }, 2000);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Identify an Animal's Breed</Text>
      <Button title="Take Photo of Animal" onPress={takePhoto} />
      {image && (
        <Image
          source={{ uri: image }}
          style={styles.image}
        />
      )}
      {loading && <ActivityIndicator size="large" style={styles.loader} />}
      {breed && <Text style={styles.resultText}>Breed: {breed}</Text>}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Know the breed? Help us improve our AI!
        </Text>
        <Button 
          title="Contribute Photo" 
          onPress={() => router.navigate("profile")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#f5f5f5",
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },
  image: {
    width: "80%",
    aspectRatio: 1,
    marginVertical: 20,
    borderRadius: 10,
  },
  loader: {
    marginTop: 20,
  },
  resultText: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 10,
    textAlign: "center",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    width: "100%",
    alignItems: "center",
  },
  footerText: {
    marginBottom: 10,
    color: "#555",
  },
});
