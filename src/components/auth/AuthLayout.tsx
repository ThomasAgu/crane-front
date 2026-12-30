import Image from "next/image";
import logo from "@/assets/logo.svg";
import logotiny from "@/assets/logotiny.svg";
import styles from "./AuthLayout.module.css"

type AuthLayoutProps = {
  title: string;
  children: React.ReactNode;
};

export default function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <main className="flex items-start justify-center bg-light">
      <div className="flex w-full">
        <div className="w-full lg:w-1/2 bg-white">
          <div className="flex w-full flex-col lg:flex-row items-center lg:justify-start justify-center p-2 mt-10 lg:mt-0 gap-2 ">
            <Image src={logotiny} alt="Logo tiny" width={50} />
            <p className={styles.logoText}>CRANE</p>
          </div>

          <div className="flex w-full flex-col items-center justify-center px-5 pb-10 pt-[6vh]">
            <div className="mb-6 w-full max-w-sm text-center">
              <h1 className="text-3xl lg:text-2xl font-bold text-darkest mb-6">{title}</h1>
              {children}
            </div>
          </div>
        </div>

        <div className={styles.rightColumn}>
          <div className={styles.logoContainer}>
            <Image
              src={logo}
              className={styles.logoImage}
              alt="Logo grande"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
