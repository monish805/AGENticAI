import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API });

client.interceptors.request.use((cfg) => {
  const t = localStorage.getItem("cp_token");
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

export default client;

export const authApi = {
  signup: (data) => client.post("/auth/signup", data).then((r) => r.data),
  login: (data) => client.post("/auth/login", data).then((r) => r.data),
  me: () => client.get("/auth/me").then((r) => r.data),
};

export const jobsApi = {
  list: (params = {}) => client.get("/jobs", { params }).then((r) => r.data),
  get: (id) => client.get(`/jobs/${id}`).then((r) => r.data),
};

export const appsApi = {
  list: () => client.get("/applications").then((r) => r.data),
  create: (data) => client.post("/applications", data).then((r) => r.data),
  update: (id, data) => client.put(`/applications/${id}`, data).then((r) => r.data),
  remove: (id) => client.delete(`/applications/${id}`).then((r) => r.data),
};

export const dashApi = {
  stats: () => client.get("/dashboard/stats").then((r) => r.data),
};

export const profileApi = {
  get: () => client.get("/profile").then((r) => r.data),
  update: (data) => client.put("/profile", data).then((r) => r.data),
};

export const aiApi = {
  analyzeResume: (data) => client.post("/ai/resume/analyze", data).then((r) => r.data),
  tailorResume: (data) => client.post("/ai/resume/tailor", data).then((r) => r.data),
  coverLetter: (data) => client.post("/ai/cover-letter", data).then((r) => r.data),
  interviewQs: (data) => client.post("/ai/interview/questions", data).then((r) => r.data),
  mockInterview: (data) => client.post("/ai/interview/mock", data).then((r) => r.data),
};
