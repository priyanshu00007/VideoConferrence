import * as React from "react";
import {
  Avatar,
  Button,
  CssBaseline,
  TextField,
  Paper,
  Box,
  Grid,
  Typography,
  Snackbar,
  Alert,
  Fade,
} from "@mui/material";
import { Link } from "react-router-dom"; 
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { AuthContext } from "../contexts/AuthContext";

const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#0072ff" },
    secondary: { main: "#00d4ff" },
    background: { default: "#0d0d2b", paper: "rgba(255,255,255,0.08)" },
  },
  typography: {
    fontFamily: "Poppins, sans-serif",
  },
});

export default function Authentication() {
  const { handleRegister, handleLogin } = React.useContext(AuthContext);

  const [formState, setFormState] = React.useState(0); // 0 = login, 1 = signup
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const handleAuth = async () => {
    try {
      if (formState === 0) {
        await handleLogin(username, password);
      } else {
        const result = await handleRegister(name, username, password);
        setMessage(result);
        setOpen(true);
        setError("");
        setUsername("");
        setPassword("");
        setName("");
        setFormState(0);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Something went wrong!";
      setError(msg);
    }
  };

  return (
    <ThemeProvider theme={darkTheme}>
      <Grid container component="main" sx={{ height: "100vh" }}>
        <CssBaseline />

        {/* Left Side Background */}
        <Grid
          item
          xs={false}
          sm={5}
          md={7}
          sx={{
            backgroundImage: "url(https://source.unsplash.com/random?video-call,technology)",
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "brightness(0.7)",
          }}
        />

        {/* Right Panel */}
        <Grid
          item
          xs={12}
          sm={7}
          md={5}
          component={Paper}
          elevation={10}
          square
          sx={{
            background: "rgba(255,255,255,0.08)",
            backdropFilter: "blur(12px)",
            borderLeft: "1px solid rgba(255,255,255,0.15)",
          }}
        >
          <Box
            sx={{
              my: 8,
              mx: 4,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              color: "#fff",
            }}
          >
            <Avatar sx={{ m: 1, bgcolor: "primary.main" }}>
              <LockOutlinedIcon />
            </Avatar>

            <Typography component="h1" variant="h5" sx={{ fontWeight: "600" }}>
              {formState === 0 ? "Welcome Back" : "Create an Account"}
            </Typography>

            {/* Toggle Buttons */}
            <Box
              sx={{
                mt: 3,
                mb: 2,
                display: "flex",
                gap: 2,
              }}
            >
              <Button
                variant={formState === 0 ? "contained" : "outlined"}
                color="primary"
                onClick={() => setFormState(0)}
                sx={{ borderRadius: "20px", px: 3 }}
              >
                Sign In
              </Button>
              <Button
                variant={formState === 1 ? "contained" : "outlined"}
                color="secondary"
                onClick={() => setFormState(1)}
                sx={{ borderRadius: "20px", px: 3 }}
              >
                Sign Up
              </Button>
            </Box>

            {/* Auth Form */}
            <Fade in timeout={600}>
              <Box component="form" noValidate sx={{ mt: 1, width: "100%" }}>
                {formState === 1 && (
                  <TextField
                    margin="normal"
                    required
                    fullWidth
                    label="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                  />
                )}

                <TextField
                    margin="normal"
                    required
                    fullWidth
                    label="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                />
                <TextField
                    margin="normal"
                    required
                    fullWidth
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />

                {error && (
                  <Typography
                    variant="body2"
                    sx={{ color: "#ff4d4d", mt: 1, textAlign: "center" }}
                  >
                    {error}
                  </Typography>
                )}

                <Button
                  type="button"
                  fullWidth
                  variant="contained"
                  color="primary"
                  sx={{
                    mt: 4,
                    mb: 2,
                    borderRadius: "30px",
                    fontWeight: "600",
                    py: 1,
                  }}
                  onClick={handleAuth}
                >
                  {formState === 0 ? "Login" : "Register"}
                </Button>

                {formState === 0 && (
                  <Typography variant="body2" sx={{ textAlign: "center" }}>
                    Don’t have an account?{" "}
                    <Link
                      sx={{ cursor: "pointer", color: "#00d4ff" }}
                      onClick={() => setFormState(1)}
                    >
                      Sign up here
                    </Link>
                  </Typography>
                )}
              </Box>
            </Fade>
          </Box>
        </Grid>
      </Grid>

      {/* Snackbar */}
      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        TransitionComponent={Fade}
      >
        <Alert
          onClose={() => setOpen(false)}
          severity="success"
          variant="filled"
          sx={{ width: "100%" }}
        >
          {message || "Registration successful!"}
        </Alert>
      </Snackbar>
    </ThemeProvider>
  );
}
