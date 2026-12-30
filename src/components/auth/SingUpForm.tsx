'use client';
import { useRouter } from "next/navigation";
import { useForm } from '@/hooks/useForm';
import { AuthService } from '@/lib/api/authService';
import { requiredValidator } from '@/lib/validators/RequiredValidator';
import { emailValidator } from '@/lib/validators/EmailValidator';
import { matchPasswordValidator } from '@/lib/validators/MatchPasswordValidator';
import { setToken } from '@/lib/session/JWTService';

import InputText from '@/components/ui/InputText';
import styles from './LoginForm.module.css';

import person from '@/assets/person.svg';
import lock from '@/assets/lock.svg';
import mail from '@/assets/mail.svg';
import Button from "@/components/ui/Button";
import { usePermissions } from "@/hooks/usePermissions";

export default function SingUpForm() {
  const router = useRouter();
  const { refreshPermissions } = usePermissions();
  

  const {
    data, updateField, updateValidity,
    showErrors, setShowErrors,
    loading, setLoading,
    apiError, setApiError, isFormValid
  } = useForm({
    email: '',
    full_name: '',
    password: '',
    repeatedPassword: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!isFormValid) return;

    setLoading(true);
    try {
      const result = await AuthService.create(data);
      setToken(result.access_token, result.token_type, result.expiration_time);
      await refreshPermissions();
      router.push('/home');
    } catch (err: any) {
      setApiError(err.message || "Error al crear la cuenta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 text-left">
      <InputText
        label="Email"
        type="text"
        placeholder={'correousuario@gmail.com'}
        value={data.email}
        setValue={(v) => updateField('email', v)}
        autoComplete="username"
        imagesrc={mail}
        submitValidators={[requiredValidator, emailValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        onValidityChange={(valid) => updateValidity('email', valid)}
      />

      <InputText
        label="Nombre de usuario"
        type="text"
        placeholder={'Nombre de usuario'}
        value={data.full_name}
        setValue={(v) => updateField('full_name', v)}
        autoComplete="name"
        imagesrc={person}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        onValidityChange={(valid) => updateValidity('full_name', valid)}
      />

      <InputText
        label="Contraseña"
        type="password"
        value={data.password}
        placeholder="********"
        setValue={(v) => updateField('password', v)}
        autoComplete="new-password"
        imagesrc={lock}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        onValidityChange={(valid) => updateValidity('password', valid)}
      />

      <InputText
        label="Repetir contraseña"
        type="password"
        placeholder="********"
        value={data.repeatedPassword}
        setValue={(v) => updateField('repeatedPassword', v)}
        autoComplete="new-password"
        imagesrc={lock}
        liveValidators={[matchPasswordValidator(data.password)]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        onValidityChange={(valid) => updateValidity('repeatedPassword', valid)}
      />

      {apiError && <p className={styles.apiErrorMessage} role="alert">{apiError}</p>}

      <Button size="lg" className="w-full" type="submit" loading={loading}>
        Crear cuenta
      </Button>

      <p className="text-darkest text-center">
        ¿Ya tenés cuenta?{' '}
        <a href="/auth/login" className="font-semibold text-blue-600 underline">iniciar sesión</a>
      </p>
    </form>
  );
}