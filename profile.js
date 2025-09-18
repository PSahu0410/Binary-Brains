import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, Image, ActivityIndicator, Alert, TouchableOpacity, Animated, TextInput } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Buffer } from 'buffer';

export default function ProfileScreen() {
    const [image, setImage] = useState(null);
    const [breed, setBreed] = useState("");
    const [loading, setLoading] = useState(false);

    // Animation values
    const slideAnim = useRef(new Animated.Value(50)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]).start();
    }, []);

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
            Alert.alert("Permission Denied", "Gallery access is required to pick photos.");
            return;
        }

        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7, allowsEditing: true, aspect: [4, 3],
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
        }
    };

    const uploadLabeledPhoto = async () => {
        if (!image || !breed.trim()) {
            Alert.alert("Missing Information", "Please select a photo and enter the breed name.");
            return;
        }

        setLoading(true);
        const filename = image.split('/').pop();
        const formData = new FormData();
        formData.append('photo', { uri: image, name: filename, type: 'image/jpeg'});
        formData.append('breed', breed);

        try {
            const response = await fetch("http://172.16.46.28:5000/upload", {
                method: 'POST',
                body: formData,
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            if (response.ok) {
                Alert.alert("Thank You!", "Your photo has been uploaded.");
                setImage(null);
                setBreed("");
            } else {
                Alert.alert("Error", "Failed to upload photo.");
            }
        } catch (error) {
            console.error("Network error:", error);
            Alert.alert("Error", "An unexpected error occurred. Check your network.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <LinearGradient colors={["#2E7D32", "#81C784"]} style={styles.container}>
            <Text style={styles.header}>Contribute Photo</Text>
            <Animated.View style={[styles.contentCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
                {image ? (
                    <>
                        <Image source={{ uri: image }} style={styles.image} />
                        <TextInput style={styles.input} placeholder="Enter Breed Name" placeholderTextColor="#999" value={breed} onChangeText={setBreed} />
                        <TouchableOpacity style={styles.uploadButton} onPress={uploadLabeledPhoto} disabled={loading || !breed.trim() || !image}>
                            {loading ? (<ActivityIndicator color="#fff" />) : (<Text style={styles.uploadButtonText}>Upload Photo</Text>)}
                        </TouchableOpacity>
                    </>
                ) : (
                    <View style={styles.placeholderContainer}>
                        <TouchableOpacity style={styles.selectButton} onPress={pickImage}>
                            <Ionicons name="add-circle-outline" size={60} color="#2E7D32" />
                            <Text style={styles.selectButtonText}>Tap to Select a Photo</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </Animated.View>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    header: {
        fontSize: 24,
        fontWeight: "bold",
        marginBottom: 40,
        color: "#fff",
    },
    contentCard: {
        backgroundColor: "#fff",
        width: 260,
        borderRadius: 15,
        padding: 15,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
        minHeight: 350,
        alignItems: "center",
        justifyContent: "center",
    },
    image: {
        width: "100%",
        height: 180,
        borderRadius: 10,
        marginBottom: 10,
        resizeMode: "cover",
    },
    input: {
        borderBottomWidth: 1,
        borderBottomColor: "#ccc",
        paddingVertical: 10,
        fontSize: 16,
        marginBottom: 30,
        width: "100%",
    },
    uploadButton: {
        backgroundColor: "#1B5E20",
        paddingVertical: 12,
        borderRadius: 10,
        alignItems: "center",
        width: "100%",
    },
    uploadButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "bold",
    },
    placeholderContainer: {
        alignItems: "center",
        justifyContent: "center",
    },
    selectButton: {
        alignItems: "center",
        padding: 20,
    },
    selectButtonText: {
        marginTop: 10,
        fontSize: 16,
        color: "#2E7D32",
    },
});