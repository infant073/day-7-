import axios from "axios";

export const API_URL = "http://localhost:5000/api/users";

const apiClient = axios.create({
  baseURL: API_URL,
});

export const fetchAllUsers = async () => {
  const response = await apiClient.get("/");
  return response.data;
};

export const createUser = async (formData) => {
  const response = await apiClient.post("/", formData);
  return response.data;
};

export const updateUser = async (id, formData) => {
  const response = await apiClient.put(`/${id}`, formData);
  return response.data;
};

export const deleteUser = async (id, role = "admin") => {
  const response = await apiClient.delete(`/${id}`, {
    data: { role },
  });
  return response.data;
};

export default apiClient;
