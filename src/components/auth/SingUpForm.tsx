'use client';
import { useRouter } from "next/navigation";
import { useForm } from '@/hooks/useForm';
import { AuthService } from '@/lib/api/authService';
import { requiredValidator } from '@/lib/validators/RequiredValidator';
import { emailValidator } from '@/lib/validators/EmailValidator';
import { matchPasswordValidator } from '@/lib/validators/MatchPasswordValidator';
import { setToken } from '@/lib/session/JWTService';

import InputText from '@/components/ui/InputText';
import Loader from '@/components/ui/Loader';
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
    <form onSubmit={handleSubmit} className="w-full text-left">
      <InputText
        label="Email"
        type="text"
        placeholder={'correousuario@gmail.com'}
        value={data.email}
        setValue={(v) => updateField('email', v)}
        imagesrc={mail}
        imagealt="Correo o nombre de usuario"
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
        imagesrc={person}
        imagealt="Nombre de usuario"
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
        imagesrc={lock}
        imagealt="Contraseña"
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
        imagesrc={lock}
        imagealt="Repetir contraseña"
        liveValidators={[matchPasswordValidator(data.password)]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        onValidityChange={(valid) => updateValidity('repeatedPassword', valid)}
      />

      {apiError && <div className={styles.apiErrorMessage}>{apiError}</div>}

      <div className="flex justify-center">
        <Loader loading={loading} />
      </div>

      <Button size="lg" className="mt-2.5 w-full" type="submit" disabled={loading}>
        Crear cuenta
      </Button>

      <p className="text-xl lg:text-sm text-darkest text-center mt-4">
        ¿Ya tenés cuenta?{' '}
        <a href="/auth/login" className="text-blue-500 underline">iniciar sesión</a>
      </p>
    </form>
  );
}