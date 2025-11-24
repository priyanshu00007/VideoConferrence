import axios from "axios";
import httpStatus from "http-status";
import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";

// Create Context
export const AuthContext = createContext({});

// Axios Client
const client = axios.create({
  baseURL: `${server}/api/v1/users`,
  headers: { "Content-Type": "application/json" },
});

// Provider
export const AuthProvider = ({ children }) => {
  const router = useNavigate();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Save token and user info
  const saveSession = (token, user) => {
    localStorage.setItem("token", token);
    if (user) localStorage.setItem("user", JSON.stringify(user));
  };

  const clearSession = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUserData(null);
  };

  // Auto login if token exists
  useEffect(() => {
    const token = localStorage.getItem("token");
    const user = localStorage.getItem("user");
    if (token && user) {
      setUserData(JSON.parse(user));
    }
  }, []);

  // Handle Register
  const handleRegister = async (name, username, password) => {
    try {
      setLoading(true);
      setAuthError("");

      const { status, data } = await client.post("/register", {
        name,
        username,
        password,
      });

      if (status === httpStatus.CREATED) {
        return data.message;
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || "Registration failed. Try again.";
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Handle Login
  const handleLogin = async (username, password) => {
    try {
      setLoading(true);
      setAuthError("");

      const { status, data } = await client.post("/login", {
        username,
        password,
      });

      if (status === httpStatus.OK) {
        saveSession(data.token, data.user);
        setUserData(data.user);
        router("/home");
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid credentials.";
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Fetch user’s meeting history
  const getHistoryOfUser = async () => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await client.get("/get_all_activity", {
        params: { token },
      });
      return data;
    } catch (err) {
      console.error("Error fetching history:", err);
      throw err;
    }
  };

  // Add meeting to history
  const addToUserHistory = async (meetingCode) => {
    try {
      const token = localStorage.getItem("token");
      const { data } = await client.post("/add_to_activity", {
        token,
        meeting_code: meetingCode,
      });
      return data;
    } catch (err) {
      console.error("Error adding to history:", err);
      throw err;
    }
  };

  // Logout function
  const handleLogout = () => {
    clearSession();
    router("/auth");
  };

  // Context data
  const data = {
    userData,
    loading,
    authError,
    handleRegister,
    handleLogin,
    handleLogout,
    getHistoryOfUser,
    addToUserHistory,
  };

  return <AuthContext.Provider value={data}>{children}</AuthContext.Provider>;
};
