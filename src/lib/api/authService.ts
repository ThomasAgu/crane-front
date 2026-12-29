import apiRequest from "./apiClient";
import { UserLoginDto } from "@/lib/dto/UserLoginDto";
import { UserCreateDto } from "@/lib/dto/UserCreateDto";
import { GoogleLoginDto } from "@/lib/dto/GoogleLoginDto";
import { AuthResponseDto } from "@/lib/dto/AuthDto";

//POST
const loginUser = (credentials: UserLoginDto) =>
  apiRequest<AuthResponseDto>("/auth/login", "POST", credentials, false);

const createUser = (newUser: UserCreateDto) =>
  apiRequest<AuthResponseDto>("/auth/register", "POST", newUser, false);

const googleLogin = (googleData: GoogleLoginDto): Promise<AuthResponseDto> => {
  return apiRequest<AuthResponseDto>("/auth/google", "POST", googleData, false);
}
  

export const AuthService = {
  login: loginUser,
  create: createUser,
  googleLogin: googleLogin,
};