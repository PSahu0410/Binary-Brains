import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Dimensions,
  ScrollView,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get("window");

// Leaf SVG path for animation
const Leaf = () => (
  <Svg width={40} height={40} viewBox="0 0 64 64" fill="none">
    <Path
      d="M32 2C20 10 12 24 12 36c0 12 8 22 20 26 12-4 20-14 20-26 0-12-8-26-20-34z"
      fill="#4CAF50"
    />
  </Svg>
);

const AnimatedLeaf = ({ initialTop, initialLeft, animationDuration }) => {
  const floatAnim = useSharedValue(0);

  useEffect(() => {
    floatAnim.value = withRepeat(
      withTiming(1, {
        duration: animationDuration,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      top: initialTop - floatAnim.value * (height + 40),
      transform: [
        {
          translateX: interpolate(
            floatAnim.value,
            [0, 0.5, 1],
            [initialLeft - 20, initialLeft + 20, initialLeft - 20]
          ),
        },
        {
          rotate: `${interpolate(floatAnim.value, [0, 1], [0, 360])}deg`,
        },
      ],
      opacity: 0.2 + interpolate(floatAnim.value, [0, 0.1, 0.9, 1], [0.5, 1, 1, 0.5]),
    };
  });

  return (
    <Animated.View
      style={[
        styles.leaf,
        animatedStyle,
        {
          left: initialLeft,
        },
      ]}
    >
      <Leaf />
    </Animated.View>
  );
};


export default function HomeScreen() {
  const [image, setImage] = useState(null);
  const [breed, setBreed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [breedInfo, setBreedInfo] = useState(null); // New state for breed info
  const [infoLoading, setInfoLoading] = useState(false); // New state for info loading
  const [myFarm, setMyFarm] = useState([]); // State to store saved animals
  
  const cowAnim = useSharedValue(0);

  useEffect(() => {
    const newLeaves = [...Array(10)].map((_, i) => ({
      key: i,
      initialTop: Math.random() * height,
      initialLeft: Math.random() * width,
      animationDuration: 10000 + Math.random() * 5000,
      delay: Math.random() * 2000,
    }));
    setLeaves(newLeaves);
    
    cowAnim.value = withRepeat(
        withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }),
        -1,
        true
    );
    loadAnimals(); // Load saved animals on app start
  }, []);

  const animatedCowStyle = useAnimatedStyle(() => {
    return {
        transform: [{
            translateX: interpolate(cowAnim.value, [0, 1], [0, width - 60])
        }]
    };
  });
  
  const fetchBreedInfo = async (breedName) => {
    if (breedName === "Unidentified") return;

    setInfoLoading(true);
    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    const systemPrompt = `You are an expert on Indian agriculture and animal husbandry. You will receive a request for information about a specific cattle breed. Your task is to provide a concise, single-paragraph summary of its key characteristics, uses (e.g., dairy, draught, dual-purpose), and any notable facts. Do not mention your persona.`;
    const userQuery = `Provide information about the ${breedName} cattle breed. Keep the response to a maximum of 100 words.`;

    const payload = {
        contents: [{ parts: [{ text: userQuery }] }],
        systemInstruction: {
            parts: [{ text: systemPrompt }]
        },
    };

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        const generatedText = result.candidates?.[0]?.content?.parts?.[0]?.text || "Information not available.";
        setBreedInfo(generatedText);
    } catch (error) {
        console.error("LLM API call failed:", error);
        setBreedInfo("Failed to fetch information.");
    } finally {
        setInfoLoading(false);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Denied", "Camera access is required.");
      return;
    }
    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled) {
      setImage(result.assets[0].uri);
      identifyBreed(result.assets[0].uri);
    }
  };

  const identifyBreed = async (uri) => {
    setLoading(true);
    setBreed(null);
    setBreedInfo(null);
    const filename = uri.split("/").pop();
    const formData = new FormData();
    formData.append("photo", { uri: uri, name: filename, type: "image/jpeg" });

    try {
      const response = await fetch("http://172.16.46.28:5000/identify-breed", {
        method: "POST",
        body: formData,
      });
      if (response.ok) {
        const data = await response.json();
        setBreed(data.prediction); // Direct assignment without confidence check
        fetchBreedInfo(data.prediction.name);
      } else {
        Alert.alert("Error", "Server failed to identify the breed.");
      }
    } catch (error) {
      console.error("Network error:", error);
      Alert.alert("Error", "An unexpected error occurred. Check your network.");
    } finally {
      setLoading(false);
    }
  };

  const loadAnimals = async () => {
    try {
      const savedAnimals = await AsyncStorage.getItem('myFarm');
      if (savedAnimals) {
        setMyFarm(JSON.parse(savedAnimals));
      }
    } catch (error) {
      console.error("Failed to load animals from storage:", error);
    }
  };

  const saveAnimal = async () => {
    if (!image || !breed) {
      Alert.alert("Error", "Please identify an animal first.");
      return;
    }
    const newAnimal = {
      id: Date.now(),
      imageUri: image,
      breed: breed.name,
      confidence: breed.confidence,
    };
    try {
      const updatedFarm = [...myFarm, newAnimal];
      await AsyncStorage.setItem('myFarm', JSON.stringify(updatedFarm));
      setMyFarm(updatedFarm);
      Alert.alert("Saved!", `${breed.name} has been added to My Farm.`);
    } catch (error) {
      console.error("Failed to save animal:", error);
    }
  };

  const deleteAnimal = async (id) => {
    try {
      const updatedFarm = myFarm.filter(animal => animal.id !== id);
      await AsyncStorage.setItem('myFarm', JSON.stringify(updatedFarm));
      setMyFarm(updatedFarm);
      Alert.alert("Deleted", "Animal removed from My Farm.");
    } catch (error) {
      console.error("Failed to delete animal:", error);
    }
  };

  return (
    <View style={styles.container}>
      {/* Animated leaves background */}
      <View style={styles.leavesContainer}>
        {[...Array(10)].map((_, i) => (
          <AnimatedLeaf key={i} {...{ key: i, initialTop: Math.random() * height, initialLeft: Math.random() * width, animationDuration: 10000 + Math.random() * 5000, delay: Math.random() * 2000 }} />
        ))}
      </View>

      {/* App name */}
      <Text style={styles.header}>FarmHub</Text>

      {/* Buttons stacked vertically */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={takePhoto}>
          <Ionicons name="camera-outline" size={32} color="#fff" />
          <Text style={styles.buttonText}>Identify Breed</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.contributeButton]}
          onPress={() => router.navigate("profile")}
        >
          <Ionicons name="cloud-upload-outline" size={32} color="#fff" />
          <Text style={styles.buttonText}>Contribute Photo</Text>
        </TouchableOpacity>
      </View>

      {/* Content card */}
      <View style={styles.contentCard}>
        {loading && <ActivityIndicator size="large" color="#4CAF50" />}
        {image && !loading && (
          <View style={styles.resultView}>
            <Image source={{ uri: image }} style={styles.image} />
            {breed && (
              <View style={styles.resultBox}>
                <Text style={styles.resultText}>Identified as:</Text>
                <Text style={styles.resultBreed}>{breed.name}</Text>
                <Text style={styles.resultConfidence}>
                  Confidence: {breed.confidence.toFixed(2)}%
                </Text>
              </View>
            )}
            {infoLoading && <ActivityIndicator size="small" color="#4CAF50" style={{marginTop: 10}} />}
            {breedInfo && (
              <View style={styles.infoBox}>
                <Text style={styles.infoTitle}>Breed Information</Text>
                <ScrollView style={styles.infoScrollView}>
                    <Text style={styles.infoText}>{breedInfo}</Text>
                </ScrollView>
              </View>
            )}
            <TouchableOpacity style={styles.saveButton} onPress={saveAnimal}>
              <Ionicons name="save-outline" size={20} color="#fff" />
              <Text style={styles.saveButtonText}>Save to My Farm</Text>
            </TouchableOpacity>
          </View>
        )}
        {myFarm.length > 0 && (
          <View style={styles.myFarmSection}>
            <Text style={styles.myFarmTitle}>My Farm</Text>
            <ScrollView horizontal style={styles.myFarmScrollView}>
              {myFarm.map(animal => (
                <View key={animal.id} style={styles.myFarmItem}>
                  <Image source={{ uri: animal.imageUri }} style={styles.myFarmImage} />
                  <Text style={styles.myFarmItemText}>{animal.breed}</Text>
                  <TouchableOpacity style={styles.deleteButton} onPress={() => deleteAnimal(animal.id)}>
                    <Ionicons name="close-circle" size={24} color="red" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Bottom cattle icons with grass */}
      <View style={styles.bottomBar}>
        <View style={styles.grass} />
        <Animated.View style={[styles.cattleIcons, animatedCowStyle]}>
          <Text style={styles.cattleEmoji}>
            🐮
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#E0F7FA", // sky-blue background
    paddingTop: 60,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  leavesContainer: {
    position: "absolute",
    width: width,
    height: height,
    zIndex: 0,
  },
  leaf: {
    position: "absolute",
  },
  header: {
    fontSize: 40, // bigger font size
    fontWeight: "bold",
    color: "#1B5E20",
    marginBottom: 30,
    textAlign: "center",
    zIndex: 1,
  },
  buttonContainer: {
    width: "80%",
    flexDirection: "column", // stack vertically
    justifyContent: "center",
    alignItems: "center",
    gap: 20, // space between buttons (if supported)
    marginBottom: 30,
    zIndex: 1,
  },
  button: {
    backgroundColor: "#4CAF50",
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: 15,
    alignItems: "center",
    width: "100%",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    flexDirection: "row",
    justifyContent: "center",
  },
  contributeButton: {
    backgroundColor: "#1B5E20",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 10,
  },
  contentCard: {
    backgroundColor: "#fff",
    width: "90%",
    borderRadius: 15,
    padding: 20,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  resultView: {
    width: "100%",
    alignItems: "center",
  },
  image: {
    width: "100%",
    height: 250,
    borderRadius: 10,
    marginBottom: 20,
    resizeMode: "cover",
  },
  resultBox: {
    backgroundColor: "#DCE7D6",
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C8E6C9",
    width: "100%",
    alignItems: "center",
  },
  resultText: {
    fontSize: 16,
    color: "#333",
  },
  resultBreed: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1B5E20",
    marginTop: 5,
  },
  resultConfidence: {
    fontSize: 14,
    fontStyle: "italic",
    color: "#555",
    marginTop: 5,
  },
  infoBox: {
    marginTop: 20,
    width: '100%',
    padding: 15,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1B5E20',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  infoScrollView: {
    maxHeight: 120, // limit the height
  },
  saveButton: {
    marginTop: 15,
    backgroundColor: "#2E7D32",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 10,
  },
  myFarmSection: {
    marginTop: 20,
    width: '100%',
  },
  myFarmTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1B5E20',
    marginBottom: 10,
  },
  myFarmScrollView: {
    paddingVertical: 10,
  },
  myFarmItem: {
    width: 120,
    marginRight: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
    position: 'relative',
  },
  myFarmImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  myFarmItemText: {
    marginTop: 5,
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  deleteButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 2,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    alignItems: "center",
    zIndex: 1,
  },
  grass: {
    width: "100%",
    height: 40,
    backgroundColor: "#4CAF50",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  cattleIcons: {
    position: "absolute",
    bottom: 10,
    width: "100%",
    alignItems: "flex-start", // Start the cow on the left
  },
  cattleEmoji: {
    fontSize: 36,
  },
});

