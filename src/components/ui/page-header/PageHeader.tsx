import React from "react";

type PageHeaderProps = {
  title: React.ReactNode;
  subtitle: string;
  children?: React.ReactNode;
};

const PageHeader = ({ title, subtitle, children }: PageHeaderProps) => {
  return (
    <div className="
        flex
        flex-col
        gap-3
        rounded-md
        px-2
        py-2
        mb-3

        tablet:flex-row
        tablet:items-center
        tablet:justify-between
      ">
      <div className="min-w-0">
        <h2 className="truncate text-xl font-semibold text-app-text">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 text-xs text-app-text-muted">
            {subtitle}
          </p>
        )}
      </div>
      {children && (
        <div
          className="
            flex
            w-full
            flex-col
            gap-2

            tablet:w-auto
            tablet:flex-row
            tablet:items-center
            tablet:justify-end
          "
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
